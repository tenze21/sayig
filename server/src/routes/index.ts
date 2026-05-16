import { Router } from "express";
import { authRouter } from "./auth.routes";
import { documentRouter } from "./document.routes";
import { signatureRequestRouter } from "./signature-request.routes";
import { userRouter } from "./user.routes";
import { verificationRouter } from "./verification.routes";

export const apiRouter = Router();

apiRouter.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

apiRouter.use("/auth", authRouter);
apiRouter.use("/documents", documentRouter);
apiRouter.use("/signature-requests", signatureRequestRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/verify", verificationRouter);
