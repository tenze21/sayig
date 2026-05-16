import type { RequestHandler } from "express";
import {
  declineSignatureRequest,
  listSignatureRequestsForSigner,
} from "../services/document.service";
import {
  getSignatureRequestForSigner,
  startNdiSignatureForRequest,
} from "../services/ndi-signature.service";
import { HttpError } from "../lib/http-error";
import { z } from "zod";

const IdParamSchema = z.object({
  id: z.uuid(),
});

function requireUser(request: Parameters<RequestHandler>[0]) {
  if (!request.user) {
    throw new HttpError(401, "Authentication required.");
  }

  return request.user;
}

export const listMySignatureRequests: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const signatureRequests = await listSignatureRequestsForSigner(user.email);

    response.json({ signatureRequests });
  }
  catch (error) {
    next(error);
  }
};

export const declineMySignatureRequest: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const { id } = IdParamSchema.parse(request.params);
    const signatureRequest = await declineSignatureRequest(id, user.email);

    response.json({ signatureRequest });
  }
  catch (error) {
    next(error);
  }
};

export const startMyNdiSignature: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const { id } = IdParamSchema.parse(request.params);
    const result = await startNdiSignatureForRequest(id, user);

    response.status(201).json(result);
  }
  catch (error) {
    next(error);
  }
};

export const getMySignatureRequest: RequestHandler = async (request, response, next) => {
  try {
    const user = requireUser(request);
    const { id } = IdParamSchema.parse(request.params);
    const signatureRequest = await getSignatureRequestForSigner(id, user);

    response.json({ signatureRequest });
  }
  catch (error) {
    next(error);
  }
};
