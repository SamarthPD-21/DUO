import { hashPassword } from "../password-file.mjs";
import type { U } from "../../types";
import { users } from "./v6-tables";

type CredentialOptions = {
  passwords?: Partial<Record<U, string>>;
  prompt?: (user: U) => Promise<string>;
};

/** Each person's salt and hash: from a supplied password, the old auth file, or a prompt. */
export async function resolveCredentials(bytes: Buffer | null, options: CredentialOptions) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes?.toString() ?? "{}");
  } catch {
    parsed = {};
  }
  const records = parsed as Partial<Record<U, { salt: string; hash: string }>> | null;
  const result = new Map<U, { salt: Buffer; hash: Buffer }>();
  for (const user of users) {
    let record = records?.[user];
    let value = options.passwords?.[user] ?? process.env["DUO_" + user.toUpperCase() + "_PASSWORD"];
    if (
      value === undefined &&
      (!record ||
        typeof record.salt !== "string" ||
        typeof record.hash !== "string" ||
        !/^[a-f0-9]{32}$/i.test(record.salt) ||
        !/^[a-f0-9]{128}$/i.test(record.hash))
    ) {
      if (!options.prompt) throw new Error("Missing credentials for " + user);
      value = await options.prompt(user);
    }
    if (value !== undefined) {
      if (value.length < 10 || value.length > 1024) throw new Error("Invalid password length");
      record = await hashPassword(value);
    }
    if (!record) throw new Error("Missing credentials");
    result.set(user, { salt: Buffer.from(record.salt, "hex"), hash: Buffer.from(record.hash, "hex") });
  }
  return result;
}
