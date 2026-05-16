import { Router } from "express";
import multer from "multer";
import {
  completeMyEncryptedSignature,
  declineMySignatureRequest,
  getMyNdiSignatureResult,
  getMySignatureRequest,
  listMySignatureRequests,
  startMyNdiSignature,
} from "../controllers/signature-request.controller";
import { HttpError } from "../lib/http-error";
import { requireAuth } from "../middlewares/auth.middleware";

export const signatureRequestRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    const isAccepted =
      file.mimetype === "application/octet-stream" ||
      file.mimetype === "application/pdf" ||
      file.originalname.toLowerCase().endsWith(".encrypted");

    if (!isAccepted) {
      callback(new HttpError(400, "Signed document must be an encrypted PDF payload."));
      return;
    }

    callback(null, true);
  },
});

signatureRequestRouter.use(requireAuth);
signatureRequestRouter.get("/", listMySignatureRequests);
signatureRequestRouter.get("/:id", getMySignatureRequest);
signatureRequestRouter.post("/:id/sign/ndi", startMyNdiSignature);
signatureRequestRouter.get("/:id/sign/ndi-result", getMyNdiSignatureResult);
signatureRequestRouter.post("/:id/complete", upload.single("document"), completeMyEncryptedSignature);
signatureRequestRouter.post("/:id/decline", declineMySignatureRequest);
