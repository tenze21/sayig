import type { RequestHandler } from "express";
import { User } from "../database/models/user.model";
import { HttpError } from "../lib/http-error";

export const getMySignatureImage: RequestHandler = async (request, response, next) => {
  try {
    if (!request.user) {
      throw new HttpError(401, "Authentication required.");
    }

    const user = await User.findByPk(request.user.id);

    if (!user?.signatureImageData || !user.signatureImageMime) {
      throw new HttpError(404, "Signature image not found.");
    }

    response.type(user.signatureImageMime).send(user.signatureImageData);
  }
  catch (error) {
    next(error);
  }
};
