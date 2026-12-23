import assert from "node:assert/strict";
import test from "node:test";
import { bestIndex } from "./compare.ts";

test("marks the best only when every value is there and of one kind", () => {
  assert.equal(bestIndex([10, 30, 20], "high"), 1);
  assert.equal(bestIndex([10, 30, 20], "low"), 0);
  assert.equal(bestIndex([10, null, 20], "high"), null);
  assert.equal(bestIndex([30, 30], "high"), null);
  assert.equal(bestIndex([10, 20], "low", false), null);
  assert.equal(bestIndex([10], "high"), null);
});
