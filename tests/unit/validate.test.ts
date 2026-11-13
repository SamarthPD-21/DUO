import test from "node:test";
import assert from "node:assert/strict";
import {
  color,
  date,
  idParam,
  int,
  text,
  ValidationError,
} from "../../lib/server/validate";
test("date accepts real ISO calendar dates only", () => {
  assert.equal(date("2026-11-12"), "2026-11-12");
  assert.throws(() => date("2026-02-30"), ValidationError);
  assert.throws(() => date("11-12-2026"), ValidationError);
  assert.equal(date("2020-01-01"), "2020-01-01");
  assert.equal(date("2100-12-31"), "2100-12-31");
  assert.throws(() => date("2019-12-31"), ValidationError);
  assert.throws(() => date("2101-01-01"), ValidationError);
});
test("path ids accept only positive safe decimal integers", () => {
  assert.equal(idParam("123"), 123);
  for (const value of ["0", " 7 ", "1e3", "-1", "9007199254740992", "junk"]) {
    assert.throws(() => idParam(value), ValidationError);
  }
});
test("bounded strings, integers and colors validate", () => {
  assert.equal(text("hello", "title", 5), "hello");
  assert.equal(text("  hello  ", "title", 5), "hello");
  assert.equal(text("  ", "title", 5, false), "");
  assert.throws(() => text("abcdef", "title", 5), ValidationError);
  assert.throws(() => text("bad\u0000text", "title", 20), ValidationError);
  assert.equal(int(3, "priority", 1, 3), 3);
  assert.throws(() => int(4, "priority", 1, 3), ValidationError);
  assert.equal(color("#aBc123"), "#aBc123");
  assert.throws(() => color("red"), ValidationError);
});
