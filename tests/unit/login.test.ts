import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("parallel logins reserve attempts before verifying passwords", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "duo-login-"));
  process.env.DUO_DATA_DIR = dataDir;
  process.env.DUO_MAX_ATTEMPTS = "1";
  process.env.DUO_SAMU_PASSWORD = "correct-password-samu";
  process.env.DUO_SANSU_PASSWORD = "correct-password-sansu";

  try {
    const [{ POST }, auth] = await Promise.all([
      import("@/app/api/login/route"),
      import("@/lib/server/auth"),
    ]);
    const before = auth.passwordVerificationCount();
    const passwords = [
      ...Array.from({ length: 20 }, () => "wrong-password"),
      "correct-password-samu",
    ];
    const responses = await Promise.all(
      passwords.map((password) =>
        POST(
          new Request("http://localhost/api/login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ password }),
          }),
        ),
      ),
    );
    const verified = auth.passwordVerificationCount() - before;
    assert.ok(verified <= 1, `expected at most one verification, got ${verified}`);
    assert.equal(responses.filter((response) => response.status === 200).length, 0);
    assert.equal(responses.at(-1)?.headers.has("set-cookie"), false);
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});
