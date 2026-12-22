import assert from "node:assert/strict";
import { test } from "node:test";
import { num } from "./format.ts";
import { parseQuery } from "./search.ts";

test("plain-language searches become filters", () => {
  assert.deepEqual(parseQuery("fitness creators in Pune under ₹10K"), { category: "Fitness", city: "Pune", maxPrice: 10_000, q: "" });
  assert.deepEqual(parseQuery("Tamil food creators over 1 lakh followers"), { language: "Tamil", category: "Food", minFollowers: 100_000, q: "" });
  assert.deepEqual(parseQuery("rising women in tier 2 under 1,20,000"), { rising: true, gender: "Female", tier: "Tier 2", maxPrice: 120_000, q: "" });
  assert.deepEqual(parseQuery("skincare Bangalore riddhi"), { category: "Beauty", city: "Bengaluru", q: "riddhi" });
  assert.deepEqual(parseQuery(""), { q: "" });
});

test("numbers use the Indian short form", () => {
  assert.deepEqual([950, 12_400, 99_999, 120_000, 1_500_000, 15_000_000].map(num), ["950", "12.4K", "1L", "1.2L", "15L", "1.5Cr"]);
});

test("the Pune food search becomes filters with nothing left over", () => {
  assert.deepEqual(parseQuery("food creators in Pune under 1 lakh followers"), { category: "Food", city: "Pune", maxFollowers: 100_000, q: "" });
});
