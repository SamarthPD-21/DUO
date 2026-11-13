import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";

const directory = mkdtempSync(join(tmpdir(), "duo-proxy-"));
process.env.DUO_DATA_DIR = directory;
const { getDb } = await import("@/lib/server/db");
const { createSession, cookieHeader } = await import("@/lib/server/auth");
const { proxy } = await import("@/proxy");

test("a locked visitor is refused while a valid logged-in session passes", () => {
  getDb().prepare("INSERT INTO lockouts(ip,failed,locked_until) VALUES('global',1,?)").run(Date.now() + 60_000);
  const lockedResponse = proxy(new NextRequest("http://localhost/api/me"));
  assert.equal(lockedResponse.status, 403);

  const session = createSession("samu");
  const sessionResponse = proxy(
    new NextRequest("http://localhost/api/me", {
      headers: { cookie: cookieHeader(session.token) },
    }),
  );
  assert.equal(sessionResponse.status, 200);
});

test.after(() => rmSync(directory, { recursive: true, force: true }));
