import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { argon2id } from "hash-wasm";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { WalletKdfParams } from "../database/models/user.model";

const KDF_PARAMS: WalletKdfParams = {
  algorithm: "argon2id",
  iterations: 3,
  parallelism: 1,
  memorySize: 64 * 1024,
  hashLength: 32,
};

export interface EncryptedWallet {
  publicAddress: string;
  encryptedPrivateKey: string;
  encryptionSalt: string;
  encryptionNonce: string;
  encryptionTag: string;
  kdfParams: WalletKdfParams;
}

async function deriveEncryptionKey(password: string, salt: Buffer, params: WalletKdfParams): Promise<Buffer> {
  const key = await argon2id({
    password,
    salt,
    iterations: params.iterations,
    parallelism: params.parallelism,
    memorySize: params.memorySize,
    hashLength: params.hashLength,
    outputType: "binary",
  });

  return Buffer.from(key);
}

export async function createEncryptedWallet(password: string): Promise<EncryptedWallet> {
  const privateKey = generatePrivateKey();
  const account = privateKeyToAccount(privateKey);
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const key = await deriveEncryptionKey(password, salt, KDF_PARAMS);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  const encrypted = Buffer.concat([cipher.update(privateKey, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    publicAddress: account.address,
    encryptedPrivateKey: encrypted.toString("base64"),
    encryptionSalt: salt.toString("base64"),
    encryptionNonce: nonce.toString("base64"),
    encryptionTag: tag.toString("base64"),
    kdfParams: KDF_PARAMS,
  };
}

export async function decryptPrivateKey(params: {
  password: string;
  encryptedPrivateKey: string;
  encryptionSalt: string;
  encryptionNonce: string;
  encryptionTag: string;
  kdfParams: WalletKdfParams;
}): Promise<string> {
  const key = await deriveEncryptionKey(
    params.password,
    Buffer.from(params.encryptionSalt, "base64"),
    params.kdfParams,
  );
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(params.encryptionNonce, "base64"));
  decipher.setAuthTag(Buffer.from(params.encryptionTag, "base64"));

  return Buffer.concat([
    decipher.update(Buffer.from(params.encryptedPrivateKey, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
