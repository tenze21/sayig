import { Router } from "express";
import multer from "multer";
import { login, me, register } from "../controllers/auth.controller";
import { HttpError } from "../lib/http-error";
import { requireAuth } from "../middlewares/auth.middleware";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
      callback(new HttpError(400, "Signature image must be PNG, JPEG, or WebP."));
      return;
    }

    callback(null, true);
  },
});

export const authRouter = Router();

authRouter.post("/register", upload.single("signatureImage"), register);
authRouter.post("/login", login);
authRouter.get("/me", requireAuth, me);
