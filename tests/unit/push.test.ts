import test from "node:test";
import assert from "node:assert/strict";
import { a, b, call, login, setup } from "./harness";
setup();
const samu = await login(a),
  sansu = await login(b);
const { pushTokens } = await import("../../lib/server/repos/push");
const phone = "ExponentPushToken[abcDEF123_-xyz]";

test("A phone registers for one person at a time", async () => {
  await call("push", "PUT", samu, { token: phone });
  await call("push", "PUT", samu, { token: phone });
  assert.deepEqual(pushTokens("samu"), [phone]);
  await call("push", "PUT", sansu, { token: phone });
  assert.deepEqual(pushTokens("samu"), []);
  assert.deepEqual(pushTokens("sansu"), [phone]);
  await call("push", "DELETE", sansu, { token: phone });
  assert.deepEqual(pushTokens("sansu"), []);
});

test("Push tokens are validated and need a session", async () => {
  await call("push", "PUT", samu, { token: "not a token" }, 400);
  await call("push", "PUT", samu, { token: phone, extra: 1 }, 400);
  await call("push", "PUT", "", { token: phone }, 401);
  assert.deepEqual(pushTokens("samu"), []);
});

test("A phone stops receiving cheers once its session signs out", async () => {
  const phone2 = await login(a);
  await call("push", "PUT", phone2, { token: phone });
  assert.deepEqual(pushTokens("samu"), [phone]);
  await call("logout", "POST", phone2, {});
  assert.deepEqual(pushTokens("samu"), []);
});

test("Sending a cheer still works with a registered phone", async () => {
  await call("push", "PUT", sansu, { token: phone });
  const r = await call("cheers", "POST", samu, { message: "go go" }, 201);
  assert.equal(r.data.message, "go go");
});
