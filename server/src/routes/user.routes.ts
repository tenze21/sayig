import { Router } from "express";
import { getMySignatureImage } from "../controllers/user.controller";
import { requireAuth } from "../middlewares/auth.middleware";

export const userRouter = Router();

userRouter.get("/me/signature-image", requireAuth, getMySignatureImage);
