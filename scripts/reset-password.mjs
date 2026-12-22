import { scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SCRYPT_PARAMS } from "../server/auth/scrypt-params.mjs";
import { ask } from "./password-prompt.mjs";
import { existing, snapshot, credential, replace } from "./admin.mjs";
const user = process.argv[2];
if (user !== "samu" && user !== "sansu") throw new Error("Specify samu or sansu");
const db = existing();
try {
  const before = snapshot(db);
  const partner = before.find((r) => r.id !== user);
  const value = await ask(user);
  const record = await credential(value);
  const check = await promisify(scrypt)(value, partner.salt, 64, SCRYPT_PARAMS);
  if (timingSafeEqual(check, partner.hash)) throw new Error("Passwords must be distinct");
  replace(db, before, { [user]: record });
  console.log("Password reset");
} finally {
  db.close();
}
