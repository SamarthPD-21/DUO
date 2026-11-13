import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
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
  assert.equal(auth.clientIp(headers), "203.0.113.4");
  delete process.env.DUO_TRUST_PROXY;
});
test("per-IP lockout activates at the configured failure threshold and can be cleared", () => {
  assert.equal(auth.lockoutState("test-ip", 100).locked, false);
  assert.equal(auth.recordFailure("test-ip", 100).locked, false);
  assert.equal(auth.lockoutState("test-ip", 101).failed, 1);
  assert.equal(auth.recordFailure("test-ip", 102).locked, true);
  assert.equal(auth.lockoutState("test-ip", 103).locked, true);
  auth.clearFailures("test-ip");
  assert.equal(auth.lockoutState("test-ip", 104).locked, false);
});
test.after(() => {
  rmSync(dir, { recursive: true, force: true });
});
