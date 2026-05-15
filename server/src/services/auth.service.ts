import bcrypt from "bcrypt";
import jwt, { type SignOptions } from "jsonwebtoken";
import env from "../config/env";
import { User } from "../database/models/user.model";
import { HttpError } from "../lib/http-error";
import { createEncryptedWallet, decryptPrivateKey } from "./wallet.service";

const PASSWORD_HASH_ROUNDS = 12;

export function issueAuthToken(user: User): string {
  const expiresIn = env.JWT_EXPIRES_IN as SignOptions["expiresIn"];

  return jwt.sign({ sub: user.id, email: user.email }, env.JWT_SECRET, {
    expiresIn,
  });
}

export async function registerUser(params: {
  email: string;
  password: string;
  signatureImage?: Express.Multer.File;
}): Promise<{ user: ReturnType<User["toPublicData"]>; token: string }> {
  const email = params.email.toLowerCase();
  const existingUser = await User.findOne({ where: { email } });

  if (existingUser) {
    throw new HttpError(409, "An account already exists for this email.");
  }

  const [passwordHash, wallet] = await Promise.all([
    bcrypt.hash(params.password, PASSWORD_HASH_ROUNDS),
    createEncryptedWallet(params.password),
  ]);

  const user = await User.create({
    email,
    passwordHash,
    publicAddress: wallet.publicAddress,
    encryptedPrivateKey: wallet.encryptedPrivateKey,
    encryptionSalt: wallet.encryptionSalt,
    encryptionNonce: wallet.encryptionNonce,
    encryptionTag: wallet.encryptionTag,
    kdfParams: wallet.kdfParams,
    signatureImageMime: params.signatureImage?.mimetype ?? null,
    signatureImageData: params.signatureImage?.buffer ?? null,
  });

  return {
    user: user.toPublicData(),
    token: issueAuthToken(user),
  };
}

export async function loginUser(params: {
  email: string;
  password: string;
}): Promise<{ user: ReturnType<User["toPublicData"]>; token: string }> {
  const user = await User.findOne({ where: { email: params.email.toLowerCase() } });

  if (!user) {
    throw new HttpError(401, "Invalid email or password.");
  }

  const passwordMatches = await bcrypt.compare(params.password, user.passwordHash);

  if (!passwordMatches) {
    throw new HttpError(401, "Invalid email or password.");
  }

  await decryptPrivateKey({
    password: params.password,
    encryptedPrivateKey: user.encryptedPrivateKey,
    encryptionSalt: user.encryptionSalt,
    encryptionNonce: user.encryptionNonce,
    encryptionTag: user.encryptionTag,
    kdfParams: user.kdfParams,
  });

  return {
    user: user.toPublicData(),
    token: issueAuthToken(user),
  };
}
