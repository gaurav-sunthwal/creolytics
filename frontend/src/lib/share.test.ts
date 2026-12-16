import assert from "node:assert/strict";
import { test } from "node:test";
import { readShare } from "./share.ts";

const empty = { rates: {}, women: "", men: "", ages: {}, cities: [{ name: "", pct: "" }] };

test("reads prices and percentages the way people type them", () => {
  assert.deepEqual(readShare({ ...empty, rates: { reel: "₹ 25,000", story: "" }, women: "62.5%", ages: { "18-24": "48", "65+": "" }, cities: [{ name: " Pune ", pct: "12" }, { name: "", pct: "" }] }),
    { rates: { reel: 25000 }, audience: { women: 62.5, ages: { "18-24": 48 }, cities: [{ name: "Pune", pct: 12 }] } });
});

test("refuses what would be saved wrong", () => {
  for (const [bad, why] of [
    [{}, /Add your price/], [{ rates: { reel: "25k" } }, /full price/], [{ rates: { reel: "0" } }, /full price/], [{ women: "most" }, /percentage/],
    [{ women: "80", men: "40" }, /more than 100/], [{ ages: { "18-24": "90", "25-34": "30" } }, /more than 100/], [{ cities: [{ name: "Pune", pct: "" }] }, /name and a percentage/],
  ] as const) assert.throws(() => readShare({ ...empty, ...bad } as never), why);
});
