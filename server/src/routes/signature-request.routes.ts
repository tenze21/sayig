import { Router } from "express";
import {
  declineMySignatureRequest,
  listMySignatureRequests,
} from "../controllers/signature-request.controller";
import { requireAuth } from "../middlewares/auth.middleware";

export const signatureRequestRouter = Router();

signatureRequestRouter.use(requireAuth);
signatureRequestRouter.get("/", listMySignatureRequests);
signatureRequestRouter.post("/:id/decline", declineMySignatureRequest);
