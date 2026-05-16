import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error";
import { verifyUploadedDocument } from "../services/verification.service";

export const verifyDocument: RequestHandler = async (request, response, next) => {
  try {
    if (!request.file) {
      throw new HttpError(400, "PDF file is required.");
    }

    response.json(await verifyUploadedDocument(request.file));
  }
  catch (error) {
    next(error);
  }
};
