import { createHash } from "node:crypto";
import { connect, nkeyAuthenticator, StringCodec, type NatsConnection } from "nats";
import QRCode from "qrcode";
import env from "../config/env";
import { Document } from "../database/models/document.model";
import { SignatureRequest } from "../database/models/signature-request.model";
import { HttpError } from "../lib/http-error";
import { createAndAnchorVerificationEnvelope } from "./verification.service";

interface NdiProofRequestData {
  proofRequestThreadId: string;
  proofRequestURL: string;
  deepLinkURL?: string;
}

type SignerUser = {
  id: string;
  email: string;
};

interface CompleteEncryptedSignatureInput {
  requestId: string;
  user: SignerUser;
  file: Express.Multer.File;
  plaintextSha256Hash: string;
  encryption: {
    algorithm: string;
    salt: string;
    iv: string;
  };
}

const sc = StringCodec();
let natsConnectionPromise: Promise<NatsConnection> | null = null;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function getThreadId(message: unknown, subject?: string): string | null {
  const payload = message as {
    pattern?: unknown;
    data?: { thid?: unknown; threadId?: unknown };
    thid?: unknown;
  };
  const threadId = payload.pattern ?? payload.data?.thid ?? payload.data?.threadId ?? payload.thid ?? subject;
  return typeof threadId === "string" ? threadId : null;
}

function pickValue(value: unknown): string | null {
  const picked = Array.isArray(value) ? value[0] : value;

  if (typeof picked === "string") {
    return picked;
  }

  if (picked && typeof picked === "object" && "value" in picked) {
    const nested = (picked as { value?: unknown }).value;
    return typeof nested === "string" ? nested : null;
  }

  return null;
}

function extractPresentationPayload(message: unknown) {
  const payload = message as {
    data?: {
      requested_presentation?: unknown;
      self_attested_attrs?: unknown;
      holder_did?: unknown;
      verification_result?: unknown;
    };
    requested_presentation?: unknown;
    self_attested_attrs?: unknown;
    holder_did?: unknown;
    verification_result?: unknown;
  };

  return payload.data?.requested_presentation || payload.data?.self_attested_attrs
    ? payload.data
    : payload;
}

function extractEsignValue(message: unknown): string | null {
  return extractAttributeValue(message, env.NDI_ESIGN_ATTRIBUTE);
}

function extractAttributeValue(message: unknown, attributeName: string): string | null {
  const inner = extractPresentationPayload(message);
  const presentation = inner.requested_presentation as {
    revealed_attrs?: Record<string, unknown>;
    self_attested_attrs?: Record<string, unknown>;
  } | undefined;
  const attrs = {
    ...(presentation?.revealed_attrs ?? {}),
    ...(presentation?.self_attested_attrs ?? {}),
    ...((inner.self_attested_attrs as Record<string, unknown> | undefined) ?? {}),
  };

  return pickValue(attrs[attributeName]);
}

function extractHolderDid(message: unknown): string | null {
  const inner = extractPresentationPayload(message);
  return typeof inner.holder_did === "string" ? inner.holder_did : null;
}

function extractVerificationResult(message: unknown): string | null {
  const inner = extractPresentationPayload(message);
  return typeof inner.verification_result === "string" ? inner.verification_result : null;
}

function getAttributeKeys(message: unknown): string[] {
  const inner = extractPresentationPayload(message);
  const presentation = inner.requested_presentation as {
    revealed_attrs?: Record<string, unknown>;
    self_attested_attrs?: Record<string, unknown>;
  } | undefined;
  const attrs = {
    ...(presentation?.revealed_attrs ?? {}),
    ...(presentation?.self_attested_attrs ?? {}),
    ...((inner.self_attested_attrs as Record<string, unknown> | undefined) ?? {}),
  };

  return Object.keys(attrs);
}

async function createNdiProofRequest(): Promise<NdiProofRequestData & { qrSvg: string }> {
  if (!env.NDI_ACCESS_TOKEN) {
    throw new HttpError(503, "NDI access token is not configured.");
  }

  const response = await fetch(`${env.NDI_API_BASE}/verifier/v1/proof-request`, {
    method: "POST",
    headers: {
      accept: "*/*",
      authorization: `Bearer ${env.NDI_ACCESS_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      proofName: "Sayig document e-signature",
      proofAttributes: [
        {
          name: env.NDI_ESIGN_ATTRIBUTE,
          restrictions: [{ schema_name: env.NDI_ESIGN_SCHEMA }],
        },
        {
          name: env.NDI_FULL_NAME_ATTRIBUTE,
          restrictions: [{ schema_name: env.NDI_FOUNDATIONAL_ID_SCHEMA }],
        },
      ],
      purpose: "ekyc",
      authenticationLevel: "Standard",
      isShortenUrl: true,
    }),
  });

  const text = await response.text();
  let json: { data?: NdiProofRequestData } & Partial<NdiProofRequestData>;

  try {
    json = JSON.parse(text) as { data?: NdiProofRequestData } & Partial<NdiProofRequestData>;
  }
  catch {
    throw new HttpError(502, `NDI returned non-JSON response: ${text}`);
  }

  if (!response.ok) {
    throw new HttpError(response.status, `NDI proof request failed: ${text}`);
  }

  const data = (json.data ?? json) as Partial<NdiProofRequestData>;

  if (!data.proofRequestThreadId || !data.proofRequestURL) {
    throw new HttpError(502, "NDI proof request response did not include a proof URL and thread ID.");
  }

  return {
    proofRequestThreadId: data.proofRequestThreadId,
    proofRequestURL: data.proofRequestURL,
    deepLinkURL: data.deepLinkURL,
    qrSvg: await QRCode.toString(data.proofRequestURL, {
      type: "svg",
      margin: 1,
      width: 280,
      color: { dark: "#111827", light: "#ffffff" },
    }),
  };
}

async function completeSignatureFromNdiPayload(threadId: string, payload: unknown): Promise<void> {
  const verificationResult = extractVerificationResult(payload);
  const attributeKeys = getAttributeKeys(payload);

  if (verificationResult && verificationResult !== "ProofValidated") {
    console.warn(`Ignoring NDI proof response for ${threadId}: ${verificationResult}`);
    return;
  }

  const signatureValue = extractEsignValue(payload);
  const signerFullName = extractAttributeValue(payload, env.NDI_FULL_NAME_ATTRIBUTE);
  const holderDid = extractHolderDid(payload);

  console.log("NDI proof response received", {
    threadId,
    verificationResult,
    holderDidPresent: Boolean(holderDid),
    signerFullNamePresent: Boolean(signerFullName),
    attributeKeys,
    signatureValueLength: signatureValue?.length ?? 0,
  });

  if (!signatureValue) {
    console.warn(`Ignoring NDI proof response for ${threadId}: missing ${env.NDI_ESIGN_ATTRIBUTE}.`);
    return;
  }

  const signatureRequest = await SignatureRequest.findOne({
    where: { ndiProofThreadId: threadId },
  });

  if (!signatureRequest || signatureRequest.status !== "pending") {
    console.warn("No pending signature request matched NDI proof response", {
      threadId,
      found: Boolean(signatureRequest),
      status: signatureRequest?.status,
    });
    return;
  }

  await signatureRequest.update({
    signerHolderDid: holderDid,
    signerFullName,
    ndiSignatureImage: signatureValue,
    ndiProofReceivedAt: new Date(),
  });

  console.log("NDI signature proof stored for browser-side signing", {
    threadId,
    signatureRequestId: signatureRequest.id,
    documentId: signatureRequest.documentId,
    holderDidPresent: Boolean(holderDid),
    signerFullNamePresent: Boolean(signerFullName),
  });
}

async function ensureNatsConnection(): Promise<NatsConnection> {
  if (!env.NDI_NATS_NKEY) {
    throw new HttpError(503, "NDI NATS nkey is not configured.");
  }

  natsConnectionPromise ??= connect({
    servers: [env.NDI_NATS_SERVER],
    authenticator: nkeyAuthenticator(new TextEncoder().encode(env.NDI_NATS_NKEY)),
  })
    .then((connection) => {
      console.log("NDI NATS connected", { server: env.NDI_NATS_SERVER });
      const sub = connection.subscribe(">");

      void (async () => {
        for await (const msg of sub) {
          let payload: unknown;

          try {
            payload = JSON.parse(sc.decode(msg.data));
          }
          catch {
            continue;
          }

          const threadId = getThreadId(payload, msg.subject);

          if (!threadId) {
            continue;
          }

          completeSignatureFromNdiPayload(threadId, payload).catch((error: unknown) => {
            console.error("Failed to complete NDI signature:", error);
          });
        }
      })();

      return connection;
    })
    .catch((error: unknown) => {
      natsConnectionPromise = null;
      console.error("NDI NATS connection failed", error);
      throw error;
    });

  return natsConnectionPromise;
}

export async function startNdiSignatureForRequest(requestId: string, user: SignerUser) {
  await ensureNatsConnection();

  const signatureRequest = await SignatureRequest.findOne({
    where: {
      id: requestId,
      signerEmail: normalizeEmail(user.email),
    },
  });

  if (!signatureRequest) {
    throw new HttpError(404, "Signature request not found.");
  }

  if (signatureRequest.status !== "pending") {
    throw new HttpError(409, "Only pending signature requests can be signed.");
  }

  const proofRequest = await createNdiProofRequest();
  await signatureRequest.update({
    signerUserId: user.id,
    ndiProofThreadId: proofRequest.proofRequestThreadId,
    ndiSignatureImage: null,
    ndiProofReceivedAt: null,
    signerHolderDid: null,
    signerFullName: null,
  });

  console.log("NDI signature proof request started", {
    signatureRequestId: signatureRequest.id,
    documentId: signatureRequest.documentId,
    threadId: proofRequest.proofRequestThreadId,
  });

  return {
    proofRequestThreadId: proofRequest.proofRequestThreadId,
    proofRequestURL: proofRequest.proofRequestURL,
    deepLinkURL: proofRequest.deepLinkURL,
    qrSvg: proofRequest.qrSvg,
    signatureRequest: signatureRequest.toPublicData(),
  };
}

export async function getSignatureRequestForSigner(requestId: string, user: SignerUser) {
  const signatureRequest = await SignatureRequest.findOne({
    where: {
      id: requestId,
      signerEmail: normalizeEmail(user.email),
    },
  });

  if (!signatureRequest) {
    throw new HttpError(404, "Signature request not found.");
  }

  const document = await Document.findByPk(signatureRequest.documentId);

  return signatureRequest.toPublicData(document);
}

export async function getNdiSignatureResultForSigner(requestId: string, user: SignerUser) {
  const signatureRequest = await SignatureRequest.findOne({
    where: {
      id: requestId,
      signerEmail: normalizeEmail(user.email),
    },
  });

  if (!signatureRequest) {
    throw new HttpError(404, "Signature request not found.");
  }

  if (!signatureRequest.ndiSignatureImage) {
    return {
      ready: false,
      signatureRequest: signatureRequest.toPublicData(),
    };
  }

  return {
    ready: true,
    signatureImage: signatureRequest.ndiSignatureImage,
    signerHolderDid: signatureRequest.signerHolderDid,
    signerFullName: signatureRequest.signerFullName,
    signatureRequest: signatureRequest.toPublicData(),
  };
}

export async function completeEncryptedSignature(input: CompleteEncryptedSignatureInput) {
  const signatureRequest = await SignatureRequest.findOne({
    where: {
      id: input.requestId,
      signerEmail: normalizeEmail(input.user.email),
    },
  });

  if (!signatureRequest) {
    throw new HttpError(404, "Signature request not found.");
  }

  if (signatureRequest.status !== "pending") {
    throw new HttpError(409, "Only pending signature requests can be completed.");
  }

  if (!signatureRequest.ndiProofReceivedAt || !signatureRequest.signerHolderDid) {
    throw new HttpError(409, "NDI e-signature proof has not been received yet.");
  }

  const document = await Document.findByPk(signatureRequest.documentId);

  if (!document) {
    throw new HttpError(404, "Document not found.");
  }

  const ciphertextHash = createHash("sha256").update(input.file.buffer).digest("hex");
  await document.update({
    pdfData: input.file.buffer,
    fileSize: input.file.size,
    sha256Hash: input.plaintextSha256Hash,
    ciphertextSha256Hash: ciphertextHash,
    encryptionAlgorithm: input.encryption.algorithm,
    encryptionSalt: input.encryption.salt,
    encryptionIv: input.encryption.iv,
    mimeType: "application/octet-stream",
    status: "completed",
  });

  await signatureRequest.update({
    signerUserId: input.user.id,
    status: "signed",
    signedAt: new Date(),
    ndiSignatureImage: null,
  });

  await signatureRequest.reload();
  await document.reload();
  await createAndAnchorVerificationEnvelope(document, signatureRequest);

  return signatureRequest.toPublicData(document);
}
