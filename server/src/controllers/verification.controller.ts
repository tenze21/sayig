import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error";
import { verifyDocumentHash, verifyUploadedDocument } from "../services/verification.service";

export const verifyDocument: RequestHandler = async (request, response, next) => {
  try {
    const documentHash = typeof request.body?.documentHash === "string" ? request.body.documentHash.trim().toLowerCase() : "";

    if (documentHash) {
      if (!/^[a-f0-9]{64}$/.test(documentHash)) {
        throw new HttpError(400, "Document hash must be a 64-character SHA-256 hex value.");
      }

      response.json(await verifyDocumentHash(documentHash));
      return;
    }

    if (!request.file) {
      throw new HttpError(400, "Document hash is required.");
    }

    response.json(await verifyUploadedDocument(request.file));
  }
  catch (error) {
    next(error);
  }
};
