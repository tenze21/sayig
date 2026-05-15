import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import env from "./config/env";
import { errorMiddleware } from "./middlewares/error.middleware";
import { apiRouter } from "./routes";

export function createApp() {
  const app = express();

  app.use(cors({
    origin: env.CORS_ORIGIN === "*" ? true : env.CORS_ORIGIN,
    credentials: true,
  }));
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  app.use("/api", apiRouter);
  app.use(errorMiddleware);

  return app;
}
