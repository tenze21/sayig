import { Router } from "express";
import multer from "multer";
import {
  createDocument,
  getDocument,
  getDocumentPdf,
  listDocuments,
} from "../controllers/document.controller";
import { HttpError } from "../lib/http-error";
import { requireAuth } from "../middlewares/auth.middleware";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    const isAccepted =
      file.mimetype === "application/pdf" ||
      file.mimetype === "application/octet-stream" ||
      file.originalname.toLowerCase().endsWith(".pdf") ||
      file.originalname.toLowerCase().endsWith(".encrypted");

    if (!isAccepted) {
      callback(new HttpError(400, "Document must be an encrypted PDF payload."));
      return;
    }

    callback(null, true);
  },
});

export const documentRouter = Router();

documentRouter.use(requireAuth);
documentRouter.get("/", listDocuments);
documentRouter.post("/", upload.single("document"), createDocument);
documentRouter.get("/:id", getDocument);
documentRouter.get("/:id/pdf", getDocumentPdf);
