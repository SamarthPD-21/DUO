import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "duo-auth-"));
process.env.DUO_DATA_DIR = dir;
process.env.DUO_MAX_ATTEMPTS = "2";
const auth = await import("../../lib/server/auth");
test("client IP trusts forwarded headers only when explicitly enabled", () => {
  const headers = new Headers({
    "x-real-ip": "198.51.100.8",
    "x-forwarded-for": "203.0.113.4, 10.0.0.1",
  });
  delete process.env.DUO_TRUST_PROXY;
  assert.equal(auth.clientIp(headers), "global");
  process.env.DUO_TRUST_PROXY = "1";
  assert.equal(auth.clientIp(headers), "10.0.0.1");
  delete process.env.DUO_TRUST_PROXY;
});
test("expired lockouts reset their counter", () => {
  auth.recordFailure("expiry-ip", 100);
  auth.recordFailure("expiry-ip", 101);
  assert.equal(auth.lockoutState("expiry-ip", 15 * 60_000 + 102).failed, 0);
  assert.equal(auth.recordFailure("expiry-ip", 15 * 60_000 + 103).locked, false);
});
test("sessions expire and can be revoked", () => {
  const session = auth.createSession("samu", 1_000);
  assert.equal(auth.userForToken(session.token, 2_000), "samu");
  assert.equal(auth.userForToken(session.token, session.expiresAt), null);
  const current = auth.createSession("sansu", 2_000);
  auth.revokeToken(current.token);
  assert.equal(auth.userForToken(current.token, 2_001), null);
});
test("credentials reload from disk and passwords are verified", async () => {
  delete process.env.DUO_SAMU_PASSWORD;
  delete process.env.DUO_SANSU_PASSWORD;
  const pairs = [
    ["samu", "password-for-samu"],
    ["sansu", "password-for-sansu"],
  ] as const;
  const records = Object.fromEntries(pairs.map(([user, password]) => {
    const salt = randomBytes(16);
    const hash = scryptSync(password, salt, 64, {
      N: 1 << 15,
      maxmem: 64 * 1024 * 1024,
    });
    return [user, { salt: salt.toString("hex"), hash: hash.toString("hex") }];
  }));
  writeFileSync(join(dir, "auth.json"), JSON.stringify(records));
  assert.equal(auth.passwordStatus(), "configured");
  assert.equal(await auth.verifyPassword("password-for-sansu"), "sansu");
  assert.equal(await auth.verifyPassword("incorrect-password"), null);
});
test("setup session revocation clears existing sessions", () => {
  const session = auth.createSession("samu");
  auth.revokeAllSessions();
  assert.equal(auth.userForToken(session.token), null);
});
test("per-IP lockout activates at the configured failure threshold and can be cleared", () => {
  assert.equal(auth.lockoutState("test-ip", 100).locked, false);
  assert.equal(auth.recordFailure("test-ip", 100).locked, false);
  assert.equal(auth.lockoutState("test-ip", 101).failed, 1);
  assert.equal(auth.recordFailure("test-ip", 102).locked, true);
  assert.equal(auth.lockoutState("test-ip", 103).locked, true);
  assert.equal(auth.recordFailure("test-ip", 104).locked, true);
  auth.clearFailures("test-ip");
  assert.equal(auth.lockoutState("test-ip", 104).locked, false);
});
test.after(() => {
  rmSync(dir, { recursive: true, force: true });
});
