import jwt from "jsonwebtoken";
import type { RequestHandler } from "express";
import env from "../config/env";
import { User } from "../database/models/user.model";
import { HttpError } from "../lib/http-error";

interface AuthTokenPayload {
  sub: string;
  email: string;
}

function parseBearerToken(header?: string): string {
  if (!header?.startsWith("Bearer ")) {
    throw new HttpError(401, "Missing bearer token.");
  }

  return header.slice("Bearer ".length);
}

export const requireAuth: RequestHandler = async (request, _response, next) => {
  try {
    const token = parseBearerToken(request.header("authorization"));
    const payload = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    const user = await User.findByPk(payload.sub);

    if (!user) {
      throw new HttpError(401, "Authenticated user no longer exists.");
    }

    request.user = user.toPublicData();
    next();
  }
  catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, "Invalid or expired token."));
  }
};
