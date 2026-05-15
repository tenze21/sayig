import { createHash } from "node:crypto";
import { Op } from "sequelize";
import { PDFDocument } from "pdf-lib";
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
}

interface CreateDocumentRequestInput {
  creatorUserId: string;
  title?: string;
  signerEmail: string;
  placement: PlacementInput;
  file: Express.Multer.File;
}

interface ParsedPdf {
  pageCount: number;
  selectedPageWidth: number;
  selectedPageHeight: number;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isPdfFile(file: Express.Multer.File): boolean {
  return file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf");
}

function ensurePlacementFitsPage(placement: PlacementInput, pageWidth: number, pageHeight: number): void {
  if (placement.x + placement.width > pageWidth || placement.y + placement.height > pageHeight) {
    throw new HttpError(400, "Signature placement is outside the selected PDF page.");
  }
}

async function parsePdf(buffer: Buffer, placement: PlacementInput): Promise<ParsedPdf> {
  let pdf: PDFDocument;

  try {
    pdf = await PDFDocument.load(buffer);
  }
  catch {
    throw new HttpError(400, "Uploaded file is not a readable PDF.");
  }

  const pageCount = pdf.getPageCount();

  if (placement.pageNumber > pageCount) {
    throw new HttpError(400, `PDF has ${pageCount} page(s), but page ${placement.pageNumber} was requested.`);
  }

  const selectedPage = pdf.getPage(placement.pageNumber - 1);
  const { width, height } = selectedPage.getSize();
  ensurePlacementFitsPage(placement, width, height);

  return {
    pageCount,
    selectedPageWidth: width,
    selectedPageHeight: height,
  };
}

export async function createDocumentForSignature(input: CreateDocumentRequestInput) {
  if (!isPdfFile(input.file)) {
    throw new HttpError(400, "Document must be a PDF file.");
  }

  const signerEmail = normalizeEmail(input.signerEmail);
  const parsedPdf = await parsePdf(input.file.buffer, input.placement);
  const signer = await User.findOne({ where: { email: signerEmail } });
  const title = input.title?.trim() || input.file.originalname.replace(/\.pdf$/i, "");
  const sha256Hash = createHash("sha256").update(input.file.buffer).digest("hex");

  return sequelize.transaction(async (transaction) => {
    const document = await Document.create(
      {
        creatorUserId: input.creatorUserId,
        title,
        originalFilename: input.file.originalname,
        mimeType: "application/pdf",
        fileSize: input.file.size,
        sha256Hash,
        pdfData: input.file.buffer,
        pageCount: parsedPdf.pageCount,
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
        pageWidth: parsedPdf.selectedPageWidth,
        pageHeight: parsedPdf.selectedPageHeight,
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
