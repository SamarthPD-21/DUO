import { randomBytes, scrypt as scryptCallback } from "node:crypto";

import { promisify } from "node:util";

import { SCRYPT_PARAMS } from "./scrypt-params.mjs";

const scrypt = promisify(scryptCallback);
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 1024;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, SCRYPT_PARAMS.keyLength, SCRYPT_PARAMS);
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}
