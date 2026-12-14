import assert from "node:assert/strict";
import { test } from "node:test";
import { toCsv } from "./csv.ts";

test("csv cells are quoted and can't run as formulas", () => {
  assert.equal(toCsv([["a", 'say "hi", ok'], ["=SUM(A1)", "@handle"]]), '"a","say ""hi"", ok"\r\n"\'=SUM(A1)","\'@handle"');
});
