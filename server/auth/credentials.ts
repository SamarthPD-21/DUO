import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { all } from "@/server/db";
import type { UserId } from "@/shared/types";
import { SCRYPT_PARAMS } from "./scrypt-params.mjs";

export type Credential = { id: UserId; salt: Uint8Array; hash: Uint8Array; revision: number };

function derive(password: string, salt: Uint8Array): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, SCRYPT_PARAMS.keyLength, SCRYPT_PARAMS, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

export async function hashNewPassword(password: string) {
  const salt = randomBytes(16);
  return { salt, hash: await derive(password, salt) };
}

export function readCredentials(): Credential[] {
  return all<Credential>("SELECT id,salt,hash,revision FROM people ORDER BY id");
}

/** True while neither password changed since `before` was read. Checked again inside the write. */
export function credentialsUnchanged(before: Credential[]): boolean {
  const after = readCredentials();
  return before.length === 2 && after.every((row, i) => row.revision === before[i]?.revision);
}

export async function passwordMatches(password: string, credential: Credential): Promise<boolean> {
  return timingSafeEqual(await derive(password, credential.salt), credential.hash);
}
