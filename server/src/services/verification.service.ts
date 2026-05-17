import { createHash } from "node:crypto";
import {
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  isHex,
  recoverMessageAddress,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import env from "../config/env";
import { Document } from "../database/models/document.model";
import { SignatureRequest } from "../database/models/signature-request.model";
import { HttpError } from "../lib/http-error";

const ANCHOR_ABI = [
  {
    type: "function",
    name: "anchorDocument",
    stateMutability: "nonpayable",
    inputs: [
      { name: "envelopeHash", type: "bytes32" },
      { name: "documentHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "getAnchor",
    stateMutability: "view",
    inputs: [{ name: "envelopeHash", type: "bytes32" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "documentHash", type: "bytes32" },
          { name: "anchorer", type: "address" },
          { name: "anchoredAt", type: "uint64" },
        ],
      },
    ],
  },
] as const;

interface VerificationEnvelope {
  version: 1;
  app: "sayig";
  document: {
    id: string;
    sha256: string;
    title: string;
    originalFilename: string;
    pageCount: number;
    signedAt: string;
  };
  signatureRequest: {
    id: string;
    signerEmail: string;
    signerFullName: string | null;
    signerHolderDid: string | null;
    ndiProofThreadId: string | null;
    placement: {
      pageNumber: number;
      x: number;
      y: number;
      width: number;
      height: number;
      pageWidth: number;
      pageHeight: number;
    };
  };
}

interface EnvelopeAnchorResult {
  signature: Hex | null;
  signerAddress: Address | null;
  anchor: {
    chainId: number;
    contractAddress: Address;
    transactionHash: Hex;
  } | null;
}

function sha256Hex(buffer: Buffer | string): string {
  return createHash("sha256").update(buffer).digest("hex");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function toBytes32(hash: string): Hex {
  const value = `0x${hash}`;

  if (!isHex(value) || value.length !== 66) {
    throw new HttpError(500, "Expected a 32-byte hash.");
  }

  return value;
}

function getAnchorConfig() {
  const contractAddress = env.SAYIG_ANCHOR_CONTRACT_ADDRESS;
  const privateKey = env.SAYIG_ANCHOR_PRIVATE_KEY;
  const rpcUrl = env.SAYIG_ANCHOR_RPC_URL;
  const chainId = env.SAYIG_ANCHOR_CHAIN_ID;

  if (!contractAddress || !privateKey || !rpcUrl || !chainId) {
    return null;
  }

  if (!isAddress(contractAddress)) {
    throw new HttpError(500, "SAYIG_ANCHOR_CONTRACT_ADDRESS is invalid.");
  }

  const normalizedPrivateKey = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;

  if (!isHex(normalizedPrivateKey) || normalizedPrivateKey.length !== 66) {
    throw new HttpError(500, "SAYIG_ANCHOR_PRIVATE_KEY must be a 32-byte hex private key.");
  }

  return {
    contractAddress,
    privateKey: normalizedPrivateKey,
    rpcUrl,
    chainId,
  } as const;
}

function publicClient(rpcUrl: string, chainId: number) {
  return createPublicClient({
    chain: {
      id: chainId,
      name: `sayig-${chainId}`,
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: { default: { http: [rpcUrl] } },
    },
    transport: http(rpcUrl),
  });
}

async function hasContractBytecode(rpcUrl: string, chainId: number, contractAddress: Address) {
  const bytecode = await publicClient(rpcUrl, chainId).getBytecode({ address: contractAddress });
  return Boolean(bytecode && bytecode !== "0x");
}

function buildEnvelope(document: Document, signatureRequest: SignatureRequest): VerificationEnvelope {
  if (!signatureRequest.signedAt) {
    throw new HttpError(409, "Signature request has not been signed.");
  }

  return {
    version: 1,
    app: "sayig",
    document: {
      id: document.id,
      sha256: document.sha256Hash,
      title: document.title,
      originalFilename: document.originalFilename,
      pageCount: document.pageCount,
      signedAt: signatureRequest.signedAt.toISOString(),
    },
    signatureRequest: {
      id: signatureRequest.id,
      signerEmail: signatureRequest.signerEmail,
      signerFullName: signatureRequest.signerFullName,
      signerHolderDid: signatureRequest.signerHolderDid,
      ndiProofThreadId: signatureRequest.ndiProofThreadId,
      placement: {
        pageNumber: signatureRequest.pageNumber,
        x: signatureRequest.x,
        y: signatureRequest.y,
        width: signatureRequest.width,
        height: signatureRequest.height,
        pageWidth: signatureRequest.pageWidth,
        pageHeight: signatureRequest.pageHeight,
      },
    },
  };
}

async function anchorEnvelope(envelopeHash: string, documentHash: string): Promise<EnvelopeAnchorResult> {
  const config = getAnchorConfig();

  if (!config) {
    return {
      signature: null,
      signerAddress: null,
      anchor: null,
    };
  }

  const account = privateKeyToAccount(config.privateKey);
  const envelopeHashBytes = toBytes32(envelopeHash);
  const documentHashBytes = toBytes32(documentHash);
  const signature = await account.signMessage({ message: { raw: envelopeHashBytes } });
  const chain = {
    id: config.chainId,
    name: `sayig-${config.chainId}`,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [config.rpcUrl] } },
  };
  const walletClient = createWalletClient({
    account,
    chain,
    transport: http(config.rpcUrl),
  });
  const client = publicClient(config.rpcUrl, config.chainId);

  const contractAddress = config.contractAddress as Address;
  const hasBytecode = await hasContractBytecode(config.rpcUrl, config.chainId, contractAddress);

  if (!hasBytecode) {
    throw new Error(`No anchor contract bytecode found at ${config.contractAddress} on chain ${config.chainId}.`);
  }

  const txHash = await walletClient.writeContract({
    address: contractAddress,
    abi: ANCHOR_ABI,
    functionName: "anchorDocument",
    args: [envelopeHashBytes, documentHashBytes],
  });

  await client.waitForTransactionReceipt({ hash: txHash });

  return {
    signature,
    signerAddress: account.address,
    anchor: {
      chainId: config.chainId,
      contractAddress: config.contractAddress,
      transactionHash: txHash,
    },
  };
}

export async function createAndAnchorVerificationEnvelope(document: Document, signatureRequest: SignatureRequest) {
  const envelope = buildEnvelope(document, signatureRequest);
  const canonicalEnvelope = stableStringify(envelope);
  const envelopeHash = sha256Hex(canonicalEnvelope);
  let anchor: EnvelopeAnchorResult | null = await anchorEnvelope(envelopeHash, document.sha256Hash).catch((error: unknown) => {
    // Keep the locally signed verification envelope even if the chain is temporarily unavailable.
    console.error("Failed to anchor Sayig verification envelope:", error);
    return null;
  });

  if (!anchor) {
    const config = getAnchorConfig();
    const account = config ? privateKeyToAccount(config.privateKey) : null;
    anchor = {
      signature: account ? await account.signMessage({ message: { raw: toBytes32(envelopeHash) } }) : null,
      signerAddress: account?.address ?? null,
      anchor: null,
    };
  }

  await document.update({
    verificationEnvelopeHash: envelopeHash,
    verificationEnvelope: envelope as unknown as Record<string, unknown>,
    verificationSignature: anchor.signature,
    verificationSignerAddress: anchor.signerAddress,
    anchorChainId: anchor.anchor?.chainId ?? null,
    anchorContractAddress: anchor.anchor?.contractAddress ?? null,
    anchorTransactionHash: anchor.anchor?.transactionHash ?? null,
  });

  return {
    envelope,
    envelopeHash,
    ...anchor,
  };
}

async function readAnchor(document: Document) {
  if (!document.verificationEnvelopeHash || !document.anchorContractAddress || !document.anchorChainId) {
    return null;
  }

  const rpcUrl = env.SAYIG_ANCHOR_RPC_URL;

  if (!rpcUrl) {
    return {
      checked: false,
      reason: "SAYIG_ANCHOR_RPC_URL is not configured.",
    };
  }

  const contractAddress = document.anchorContractAddress as Address;
  const hasBytecode = await hasContractBytecode(rpcUrl, document.anchorChainId, contractAddress);

  if (!hasBytecode) {
    return {
      checked: false,
      reason: `No anchor contract bytecode found at ${document.anchorContractAddress} on chain ${document.anchorChainId}.`,
      transactionHash: document.anchorTransactionHash,
      chainId: document.anchorChainId,
      contractAddress: document.anchorContractAddress,
    };
  }

  const anchor = await publicClient(rpcUrl, document.anchorChainId).readContract({
    address: contractAddress,
    abi: ANCHOR_ABI,
    functionName: "getAnchor",
    args: [toBytes32(document.verificationEnvelopeHash)],
  });

  return {
    checked: true,
    anchored: anchor.anchoredAt > 0n,
    documentHashMatches: anchor.documentHash.toLowerCase() === `0x${document.sha256Hash}`.toLowerCase(),
    anchorer: anchor.anchorer,
    anchoredAt: Number(anchor.anchoredAt),
    transactionHash: document.anchorTransactionHash,
    chainId: document.anchorChainId,
    contractAddress: document.anchorContractAddress,
  };
}

async function verifyEnvelopeSignature(document: Document) {
  if (!document.verificationEnvelopeHash || !document.verificationSignature || !document.verificationSignerAddress) {
    return false;
  }

  const recovered = await recoverMessageAddress({
    message: { raw: toBytes32(document.verificationEnvelopeHash) },
    signature: document.verificationSignature as Hex,
  });

  return recovered.toLowerCase() === document.verificationSignerAddress.toLowerCase();
}

function getEnvelopeSignedAt(document: Document): string | null {
  const envelope = document.verificationEnvelope as {
    document?: {
      signedAt?: unknown;
    };
  } | null;
  const signedAt = envelope?.document?.signedAt;

  return typeof signedAt === "string" ? signedAt : null;
}

export async function verifyDocumentHash(documentHash: string) {
  const document = await Document.findOne({
    where: {
      sha256Hash: documentHash,
      status: "completed",
    },
  });

  if (!document) {
    return {
      verified: false,
      documentHash,
      message: "No completed Sayig document matches this file hash.",
    };
  }

  return {
    verified: true,
    documentHash,
    document: document.toSummary(),
    verification: {
      envelopeHash: document.verificationEnvelopeHash,
      envelope: document.verificationEnvelope,
      signedAt: getEnvelopeSignedAt(document),
      signature: document.verificationSignature,
      signerAddress: document.verificationSignerAddress,
      signatureValid: await verifyEnvelopeSignature(document),
      anchor: await readAnchor(document),
    },
  };
}

export async function verifyUploadedDocument(file: Express.Multer.File) {
  return verifyDocumentHash(sha256Hex(file.buffer));
}
