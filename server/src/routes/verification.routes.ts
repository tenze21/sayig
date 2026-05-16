import { Router } from "express";
import multer from "multer";
import { verifyDocument } from "../controllers/verification.controller";
import { HttpError } from "../lib/http-error";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    const isPdf = file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      callback(new HttpError(400, "Document must be a PDF file."));
      return;
    }

    callback(null, true);
  },
});

export const verificationRouter = Router();

verificationRouter.post("/", upload.single("document"), verifyDocument);
