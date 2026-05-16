import type { RequestHandler } from "express";
import { z } from "zod";
import {
  createDocumentForSignature,
  getDocumentForUser,
  listCreatedDocuments,
} from "../services/document.service";
import { HttpError } from "../lib/http-error";

const CreateDocumentSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  signerEmail: z.email().max(320),
  pageNumber: z.coerce.number().int().min(1),
  x: z.coerce.number().min(0),
  y: z.coerce.number().min(0),
  width: z.coerce.number().positive(),
  height: z.coerce.number().positive(),
  pageWidth: z.coerce.number().positive(),
  pageHeight: z.coerce.number().positive(),
  pageCount: z.coerce.number().int().min(1),
  encryptionAlgorithm: z.string().min(1).max(64),
  encryptionSalt: z.string().min(1).max(128),
  encryptionIv: z.string().min(1).max(128),
});

const IdParamSchema = z.object({
  id: z.uuid(),
});

function requireUser(request: Parameters<RequestHandler>[0]) {
  if (!request.user) {
    throw new HttpError(401, "Authentication required.");
  }

  return request.user;
}

export const createDocument: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const body = CreateDocumentSchema.parse(request.body);

    if (!request.file) {
      throw new HttpError(400, "PDF file is required.");
    }

    const result = await createDocumentForSignature({
      creatorUserId: user.id,
      title: body.title,
      signerEmail: body.signerEmail,
      placement: {
        pageNumber: body.pageNumber,
        x: body.x,
        y: body.y,
        width: body.width,
        height: body.height,
        pageWidth: body.pageWidth,
        pageHeight: body.pageHeight,
      },
      pageCount: body.pageCount,
      encryption: {
        algorithm: body.encryptionAlgorithm,
        salt: body.encryptionSalt,
        iv: body.encryptionIv,
      },
      file: request.file,
    });

    response.status(201).json(result);
  }
  catch (error) {
    next(error);
  }
};

export const listDocuments: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const documents = await listCreatedDocuments(user.id);

    response.json({ documents });
  }
  catch (error) {
    next(error);
  }
};

export const getDocument: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const { id } = IdParamSchema.parse(request.params);
    const { document, signatureRequests } = await getDocumentForUser(id, user);

    response.json({
      document: document.toSummary(),
      signatureRequests,
    });
  }
  catch (error) {
    next(error);
  }
};

export const getDocumentPdf: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const { id } = IdParamSchema.parse(request.params);
    const { document } = await getDocumentForUser(id, user);

    response
      .type("application/octet-stream")
      .setHeader("Content-Disposition", `attachment; filename="${document.originalFilename}.encrypted"`)
      .send(document.pdfData);
  }
  catch (error) {
    next(error);
  }
};
