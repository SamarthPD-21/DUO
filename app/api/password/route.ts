import { changePassword } from "@/server/auth/change-password";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/server/auth/hash-password.mjs";
import { sessionCookie } from "@/server/auth/sessions";
import { password } from "@/server/http/fields";
import { action, json } from "@/server/http/handlers";

const FIELDS = {
  current: password(1, MAX_PASSWORD_LENGTH),
  next: password(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH),
};

export const PUT = action(FIELDS, async ({ user }, { current, next }) => {
  const token = await changePassword(user, current, next);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token) });
});
