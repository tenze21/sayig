import { createHash } from "node:crypto";
import { Op } from "sequelize";
import { sequelize } from "../config/database";
import { Document } from "../database/models/document.model";
import { SignatureRequest } from "../database/models/signature-request.model";
import { User } from "../database/models/user.model";
import { HttpError } from "../lib/http-error";

interface PlacementInput {
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  pageWidth: number;
  pageHeight: number;
}

interface CreateDocumentRequestInput {
  creatorUserId: string;
  title?: string;
  signerEmail: string;
  placement: PlacementInput;
  pageCount: number;
  encryption: {
    algorithm: string;
    salt: string;
    iv: string;
  };
  file: Express.Multer.File;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function ensurePlacementFitsPage(placement: PlacementInput, pageWidth: number, pageHeight: number): void {
  if (placement.x + placement.width > pageWidth || placement.y + placement.height > pageHeight) {
    throw new HttpError(400, "Signature placement is outside the selected PDF page.");
  }
}

export async function createDocumentForSignature(input: CreateDocumentRequestInput) {
  if (input.placement.pageNumber > input.pageCount) {
    throw new HttpError(400, `PDF has ${input.pageCount} page(s), but page ${input.placement.pageNumber} was requested.`);
  }

  ensurePlacementFitsPage(input.placement, input.placement.pageWidth, input.placement.pageHeight);

  const signerEmail = normalizeEmail(input.signerEmail);
  const signer = await User.findOne({ where: { email: signerEmail } });
  const title = input.title?.trim() || input.file.originalname.replace(/\.pdf$/i, "");
  const ciphertextHash = createHash("sha256").update(input.file.buffer).digest("hex");

  return sequelize.transaction(async (transaction) => {
    const document = await Document.create(
      {
        creatorUserId: input.creatorUserId,
        title,
        originalFilename: input.file.originalname,
        mimeType: "application/octet-stream",
        fileSize: input.file.size,
        sha256Hash: ciphertextHash,
        pdfData: input.file.buffer,
        pageCount: input.pageCount,
        encryptionAlgorithm: input.encryption.algorithm,
        encryptionSalt: input.encryption.salt,
        encryptionIv: input.encryption.iv,
        ciphertextSha256Hash: ciphertextHash,
        status: "pending",
      },
      { transaction },
    );

    const signatureRequest = await SignatureRequest.create(
      {
        documentId: document.id,
        creatorUserId: input.creatorUserId,
        signerUserId: signer?.id ?? null,
        signerEmail,
        pageNumber: input.placement.pageNumber,
        x: input.placement.x,
        y: input.placement.y,
        width: input.placement.width,
        height: input.placement.height,
        pageWidth: input.placement.pageWidth,
        pageHeight: input.placement.pageHeight,
        status: "pending",
      },
      { transaction },
    );

    return {
      document: document.toSummary(),
      signatureRequest: signatureRequest.toPublicData(document),
    };
  });
}

export async function listCreatedDocuments(creatorUserId: string) {
  const documents = await Document.findAll({
    where: { creatorUserId },
    order: [["createdAt", "DESC"]],
  });

  return documents.map((document) => document.toSummary());
}

export async function listSignatureRequestsForSigner(signerEmail: string) {
  const requests = await SignatureRequest.findAll({
    where: {
      signerEmail: normalizeEmail(signerEmail),
      status: {
        [Op.ne]: "cancelled",
      },
    },
    order: [["requestedAt", "DESC"]],
  });
  const documents = await Document.findAll({
    where: {
      id: requests.map((request) => request.documentId),
    },
  });
  const documentById = new Map(documents.map((document) => [document.id, document]));

  return requests.map((request) => request.toPublicData(documentById.get(request.documentId) ?? null));
}

export async function getDocumentForUser(documentId: string, user: { id: string; email: string }) {
  const document = await Document.findByPk(documentId);

  if (!document) {
    throw new HttpError(404, "Document not found.");
  }

  const canAccessAsCreator = document.creatorUserId === user.id;
  const canAccessAsSigner = await SignatureRequest.findOne({
    where: {
      documentId,
      signerEmail: normalizeEmail(user.email),
    },
  });

  if (!canAccessAsCreator && !canAccessAsSigner) {
    throw new HttpError(403, "You do not have access to this document.");
  }

  const requests = await SignatureRequest.findAll({
    where: { documentId },
    order: [["createdAt", "ASC"]],
  });

  return {
    document,
    signatureRequests: requests.map((request) => request.toPublicData()),
  };
}

export async function declineSignatureRequest(requestId: string, signerEmail: string) {
  const signatureRequest = await SignatureRequest.findOne({
    where: {
      id: requestId,
      signerEmail: normalizeEmail(signerEmail),
    },
  });

  if (!signatureRequest) {
    throw new HttpError(404, "Signature request not found.");
  }

  if (signatureRequest.status !== "pending") {
    throw new HttpError(409, "Only pending signature requests can be declined.");
  }

  await signatureRequest.update({
    status: "declined",
    declinedAt: new Date(),
  });

  const document = await Document.findByPk(signatureRequest.documentId);
  return signatureRequest.toPublicData(document);
}
