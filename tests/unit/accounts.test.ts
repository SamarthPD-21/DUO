import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { NextRequest } from "next/server";
import { dir, path, origin, temp, cli, setup, a, b, twice, request, call, login, noParams } from "./harness";
const { proxy } = await import("../../proxy");
const { POST } = await import("../../app/api/login/route");
const { getDb } = await import("../../server/db/index");
const page = (url: string, cookie = "") => proxy(new NextRequest(origin + url, { headers: { cookie } }));
function privateResponse(response: Response, status: number) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
}
test("Missing planner and startup mismatches", async () => {
  for (const name of ["unlock", "reset-password", "backup"]) {
    assert.notEqual(cli(name, twice(a), ["samu"]).status, 0);
    assert.ok(!existsSync(path));
  }
  privateResponse(page("/api/me"), 503);
  await call("me", "GET", "", undefined, 503);
  assert.ok(!existsSync(path));
  setup();
  const db = new DatabaseSync(path);
  db.exec("PRAGMA user_version=4");
  privateResponse(page("/"), 503);
  db.exec("PRAGMA user_version=7;UPDATE meta SET value='UTC' WHERE key='timezone'");
  await call("me", "GET", "", undefined, 503);
  db.exec("UPDATE meta SET value='Asia/Kolkata' WHERE key='timezone'");
  db.close();
});
test("Confirmed replacement preserves legacy files", async () => {
  const other = temp();
  writeFileSync(join(other, "duo.db"), "old");
  assert.notEqual(cli("setup", twice(a) + twice(b), [], other).status, 0);
  assert.ok(!existsSync(join(other, "planner.db")));
  assert.ok(!existsSync(join(dir, "auth.json")));
  writeFileSync(join(dir, "auth.json"), "rollback");
  const first = await login(a),
    second = await login(b);
  assert.notEqual(cli("setup").status, 0);
  const run = cli("setup", twice(a + "!") + twice(b + "!"), ["--replace-credentials"]);
  assert.equal(run.status, 0, run.stderr);
  for (const token of [first, second]) await call("me", "GET", token, undefined, 401);
  assert.equal(readFileSync(join(dir, "auth.json"), "utf8"), "rollback");
  await login(a + "!");
  await login(b + "!");
  assert.equal(cli("setup", twice(a) + twice(b), ["--replace-credentials"]).status, 0);
});
test("Browser writes and private redirects", async () => {
  const login = () => request("login", "POST", "", { password: a });
  for (const [key, value] of [
    ["origin", "https://other.test"],
    ["x-duo", ""],
    ["origin", ""],
    ["sec-fetch-site", "cross-site"],
  ]) {
    const r = login();
    if (value) r.headers.set(key, value);
    else r.headers.delete(key);
    privateResponse(await POST(r), 403);
  }
  for (const url of ["/plan", "/"]) {
    const r = page(url);
    privateResponse(r, 307);
    assert.equal(r.headers.get("location"), origin + "/login");
  }
  privateResponse(page("/api/day"), 401);
  const large = login();
  large.headers.set("content-length", "8192");
  privateResponse(proxy(new NextRequest(large)), 200);
  Object.assign(process.env, { NODE_ENV: "production" });
  try {
    // Without DUO_ORIGIN, a same-origin write over plain http (a home or LAN install) must be allowed...
    delete process.env.DUO_ORIGIN;
    assert.notEqual((await POST(login())).status, 503);
    // ...and a write from any other origin refused.
    const foreign = login();
    foreign.headers.set("origin", "https://evil.example");
    assert.equal((await POST(foreign)).status, 403);
    process.env.DUO_ORIGIN = "https://example.org";
    const r = login();
    r.headers.set("origin", process.env.DUO_ORIGIN);
    assert.match((await POST(r)).headers.get("set-cookie") ?? "", /Secure/);
  } finally {
    Object.assign(process.env, { NODE_ENV: "test" });
    delete process.env.DUO_ORIGIN;
  }
});
test("Streaming and malformed requests", async () => {
  const r = request("login", "POST", "", {});
  r.headers.set("content-type", "application/jsonwrong");
  privateResponse(await POST(r), 415);
  await call("login", "POST", "", new Uint8Array([255]), 400);
  await call("login", "POST", "", { password: "x".repeat(131072) }, 413);
  assert.ok(!getDb().prepare("SELECT 1 FROM meta WHERE key='login:lease'").get());
});
test("Two people signing in at once both get in, and a stale lease does not", async () => {
  const attempt = () => POST(request("login", "POST", "", { password: a }));
  const pair = await Promise.all([attempt(), attempt()]);
  assert.deepEqual(
    pair.map((r) => r.status),
    [200, 200],
  );
  const db = getDb();
  for (const sql of [
    "UPDATE people SET revision=revision+1 WHERE id='sansu'",
    "UPDATE meta SET value=json_set(value,'$.expires',1) WHERE key='login:lease'",
    "UPDATE meta SET value=json_set(value,'$.nonce','other') WHERE key='login:lease'",
  ]) {
    const pending = attempt();
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(db.prepare("SELECT 1 FROM meta WHERE key='login:lease'").get());
    db.exec(sql);
    privateResponse(await pending, 429);
  }
  assert.ok(
    db.prepare("SELECT 1 FROM meta WHERE key='login:lease' AND json_extract(value,'$.nonce')='other'").get(),
  );
  assert.equal(cli("unlock").status, 0);
});
test("First failure locks outsiders", async () => {
  const first = await login(a),
    second = await login(b);
  assert.equal((await call("me", "GET", first)).data.id, "samu");
  assert.equal((await call("me", "GET", second)).data.id, "sansu");
  await call("login", "POST", first, { password: b }, 409);
  process.env.DUO_LOCK_MINUTES = "1441";
  const r = await call("login", "POST", "", { password: "wrong" }, 403);
  assert.deepEqual(r.data, { error: "locked", retryAfter: 900 });
  const db = getDb();
  const expiry = () => db.prepare("SELECT locked_until FROM lockouts WHERE ip='global'").get()?.locked_until;
  const until = expiry();
  for (const url of ["/plan", "/api/me", "/login"]) privateResponse(page(url), 403);
  for (const path of ["me", "notes", "classes", "deadlines"]) {
    assert.equal((await call(path, "GET", "", undefined, 403)).data.error, "locked");
    await call(path, "GET", first);
  }
  await call("login", "POST", "", { password: b }, 403);
  assert.equal(expiry(), until);
  db.exec("UPDATE lockouts SET locked_until=1;INSERT INTO lockouts VALUES('ip',2,4102444800000)");
  await call("login", "POST", "", { password: b }, 403);
  db.exec("UPDATE lockouts SET locked_until=1");
  await login(b);
  privateResponse(page("/plan", second), 308);
  privateResponse(page("/login", second), 307);
});
test("Password window, rotation and isolated reset", async () => {
  const first = await login(a),
    other = await login(a),
    partner = await login(b);
  const db = getDb();
  const next = "  🐚🐚🐚🐚  ";
  const change = (cookie: string, current: string, status: number, value = next) =>
    call("password", "PUT", cookie, { current, next: value }, status);
  await change(first, a, 400, b);
  await Promise.all(Array.from({ length: 4 }, () => change(first, "bad", 403)));
  await change(first, "bad", 429);
  await change(first, a, 429);
  db.exec("UPDATE meta SET value='[1,2,3,4,5]' WHERE key='password:failed:samu'");
  await change(partner, "bad", 403);
  await call("login", "POST", "", { password: "wrong" }, 403);
  db.exec("INSERT INTO meta VALUES('login:lease','{}')");
  const rotated = (await change(first, a, 200)).cookie;
  assert.ok(db.prepare("SELECT 1 FROM meta WHERE key='password:failed:sansu'").get());
  assert.ok(db.prepare("SELECT 1 FROM meta WHERE key='login:lease'").get());
  await call("me", "GET", "", undefined, 403);
  await call("me", "GET", partner);
  await call("me", "GET", rotated);
  assert.equal(cli("unlock").status, 0);
  for (const token of [first, other]) await call("me", "GET", token, undefined, 401);
  await login(next);
  assert.notEqual(cli("reset-password", twice(b), ["samu"]).status, 0);
  await call("login", "POST", "", { password: "wrong" }, 403);
  db.exec("INSERT INTO meta VALUES('login:lease','{}')");
  const result = cli("reset-password", twice(a), ["samu"]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(dir, "auth.json"), "utf8"), "rollback");
  await call("me", "GET", rotated, undefined, 401);
  await call("me", "GET", partner);
  await login(a);
});
test("Verified backup restores committed rows", () => {
  const result = cli("backup");
  assert.equal(result.status, 0, result.stderr);
  const backups = join(dir, "backups");
  const file = join(backups, readdirSync(backups)[0]);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(statSync(backups).mode & 0o777, 0o700);
  const copy = new DatabaseSync(file, { readOnly: true });
  assert.equal(copy.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
  assert.deepEqual(
    copy.prepare("SELECT * FROM sessions").all(),
    getDb().prepare("SELECT * FROM sessions").all(),
  );
  copy.close();
});
test("Competing password revisions and busy writes", async () => {
  const db = getDb();
  const cookie = await login(a);
  const { PUT } = await import("../../app/api/password/route");
  const next = "new secret password";
  for (const user of ["samu", "sansu"]) {
    const pending = PUT(request("password", "PUT", cookie, { current: a, next }), noParams);
    await new Promise((resolve) => setImmediate(resolve));
    db.prepare("UPDATE people SET revision=revision+1 WHERE id=?").run(user);
    privateResponse(await pending, 409);
    const result = cli("reset-password", twice(next), ["samu"], dir, {
      NODE_OPTIONS: "--import ./tests/unit/fixtures/admin-fault.mjs",
      DUO_FAULT: user,
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Credentials changed/);
    await call("me", "GET", cookie);
  }
  const blocker = new DatabaseSync(path);
  db.exec("PRAGMA busy_timeout=1");
  try {
    blocker.exec("BEGIN IMMEDIATE");
    await call("login", "POST", "", { password: a }, 503);
  } finally {
    blocker.close();
    db.exec("PRAGMA busy_timeout=5000");
  }
  await login(a);
  await call("logout", "POST", cookie, {});
  await call("me", "GET", cookie, undefined, 401);
});
test("Corrupt backup is rejected", () => {
  const result = cli("backup", "", [], dir, {
    NODE_OPTIONS: "--import ./tests/unit/fixtures/admin-fault.mjs",
    DUO_FAULT: "backup",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Backup verification failed/);
  assert.equal(getDb().prepare("PRAGMA foreign_key_check").get(), undefined);
});
