import { Router } from "express";
import {
  declineMySignatureRequest,
  getMySignatureRequest,
  listMySignatureRequests,
  startMyNdiSignature,
} from "../controllers/signature-request.controller";
import { requireAuth } from "../middlewares/auth.middleware";

export const signatureRequestRouter = Router();

signatureRequestRouter.use(requireAuth);
signatureRequestRouter.get("/", listMySignatureRequests);
signatureRequestRouter.get("/:id", getMySignatureRequest);
signatureRequestRouter.post("/:id/sign/ndi", startMyNdiSignature);
signatureRequestRouter.post("/:id/decline", declineMySignatureRequest);
