import assert from "node:assert/strict";
import { test } from "node:test";
import { USD, free, model, stageTotal, stages } from "./costs.ts";

test("free-tier model at 15,000 creators and 1,000 visitors a day", () => {
  const m = model();
  assert.equal(m.transferGB, 45);
  assert.ok(m.transferGB < free.vercelGB);
  assert.ok(m.firstYearMB < free.neonGB * 1000, "first year fits Neon's free storage");
  assert.ok(m.yearsInFreeDb > 1 && m.yearsInFreeDb < 3);
  assert.ok(m.cuHours <= free.neonCuHours, "12 awake hours a day fit the free compute");
  assert.ok(m.alwaysOnCuHours > free.neonCuHours, "a database kept awake all day does not");
  assert.ok(m.r2GB < free.r2GB);
  assert.equal(m.refreshPerDay, 1072);
});

test("stage totals add their parts", () => {
  assert.deepEqual(stageTotal(stages[0].items), { low: 0, high: 0 });
  assert.deepEqual(stageTotal(stages[2].items), { low: 42 * USD, high: 62 * USD });
});
