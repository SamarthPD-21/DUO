import test from "node:test";
import assert from "node:assert/strict";
import {
  color,
  date,
  int,
  text,
  ValidationError,
} from "../../lib/server/validate";
test("date accepts real ISO calendar dates only", () => {
  assert.equal(date("2026-11-12"), "2026-11-12");
  assert.throws(() => date("2026-02-30"), ValidationError);
  assert.throws(() => date("11-12-2026"), ValidationError);
});
test("bounded strings, integers and colors validate", () => {
  assert.equal(text("hello", "title", 5), "hello");
  assert.throws(() => text("abcdef", "title", 5), ValidationError);
  assert.equal(int(3, "priority", 1, 3), 3);
  assert.throws(() => int(4, "priority", 1, 3), ValidationError);
  assert.equal(color("#aBc123"), "#aBc123");
  assert.throws(() => color("red"), ValidationError);
});
