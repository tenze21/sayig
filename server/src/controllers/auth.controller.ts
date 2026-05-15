import type { RequestHandler } from "express";
import { z } from "zod";
import { loginUser, registerUser } from "../services/auth.service";

const AuthSchema = z.object({
  email: z.email().max(320),
  password: z.string().min(8).max(128),
});

export const register: RequestHandler = async (request, response, next) => {
  try {
    const body = AuthSchema.parse(request.body);
    const result = await registerUser({
      ...body,
      signatureImage: request.file,
    });

    response.status(201).json(result);
  }
  catch (error) {
    next(error);
  }
};

export const login: RequestHandler = async (request, response, next) => {
  try {
    const body = AuthSchema.parse(request.body);
    const result = await loginUser(body);

    response.json(result);
  }
  catch (error) {
    next(error);
  }
};

export const me: RequestHandler = (request, response) => {
  response.json({ user: request.user });
};
