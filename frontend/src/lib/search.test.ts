import assert from "node:assert/strict";
import { test } from "node:test";
import { num } from "./format.ts";
import { completions, noFilters, parseQuery, siteQuery } from "./search.ts";

test("plain-language searches become filters", () => {
  assert.deepEqual(parseQuery("fitness creators in Pune under ₹10K"), { category: "Fitness", city: "Pune", maxPrice: 10_000, q: "" });
  assert.deepEqual(parseQuery("Tamil food creators over 1 lakh followers"), { language: "Tamil", category: "Food", minFollowers: 100_000, q: "" });
  assert.deepEqual(parseQuery("rising women in tier 2 under 1,20,000"), { rising: true, gender: "Female", tier: "Tier 2", maxPrice: 120_000, q: "" });
  assert.deepEqual(parseQuery("skincare Bangalore riddhi"), { category: "Beauty", city: "Bengaluru", q: "riddhi" });
  assert.deepEqual(parseQuery(""), { q: "" });
});

test("a site is asked only for what it can understand", () => {
  const ask = (text: string) => siteQuery({ ...noFilters, ...parseQuery(text) }, "instagram");
  assert.equal(ask("fitness creators in Bangalore under 1 lakh followers"), "Fitness influencer Bengaluru");
  assert.equal(ask("Tamil yoga"), "Tamil yoga influencer");
  assert.equal(ask("Pune"), "influencer Pune");
  assert.equal(ask("under 10k"), "");
  assert.equal(siteQuery({ ...noFilters, category: "Fitness" }, "linkedin"), "Fitness content creator");
  assert.equal(siteQuery({ ...noFilters, q: "yoga", city: "Pune" }, "youtube"), "yoga Pune");
  assert.equal(siteQuery({ ...noFilters, city: "Pune" }, "youtube"), "vlogs Pune");
});

test("misspelt words still become filters", () => {
  assert.deepEqual(parseQuery("I need fitnes creaters in banglore under 2 lakhs folowers"), { category: "Fitness", city: "Bengaluru", maxFollowers: 200_000, q: "" });
  assert.deepEqual(parseQuery("Looking for gujrati fasion influensers in Dehli?"), { language: "Gujarati", category: "Fashion", city: "Delhi", q: "" });
  assert.deepEqual(parseQuery("music creators in hydrabad budget 1.5 lakh"), { category: "Music & dance", city: "Hyderabad", maxPrice: 150_000, q: "" });
});

test("the last word is completed while typing", () => {
  const texts = (q: string) => completions(q).map((c) => c.text);
  assert.deepEqual(texts("fitness creators in pu"), ["fitness creators in Pune", "fitness creators in Punjabi"]);
  assert.deepEqual(completions("banglore"), [{ label: "Bengaluru", kind: "City", text: "Bengaluru" }]);
  assert.deepEqual(texts("bang"), ["Bengaluru"]);
  for (const q of ["", "p", "creators in", "Pune", "Pune ", "@pune", "Suraj"]) assert.deepEqual(texts(q), [], q);
  for (const t of texts("mus")) assert.deepEqual(parseQuery(t), { category: "Music & dance", q: "" });
});

test("names close to a known word are not corrected", () => {
  for (const q of ["Suraj Kapur", "Tamal", "Marathe", "Punit", "Koshi", "Ridhi Sharma", "@fitnes", "fitnes.girl"]) assert.deepEqual(parseQuery(q), { q });
});

test("numbers use the Indian short form", () => {
  assert.deepEqual([950, 12_400, 99_999, 120_000, 1_500_000, 15_000_000].map(num), ["950", "12.4K", "1L", "1.2L", "15L", "1.5Cr"]);
});

test("the Pune food search becomes filters with nothing left over", () => {
  assert.deepEqual(parseQuery("food creators in Pune under 1 lakh followers"), { category: "Food", city: "Pune", maxFollowers: 100_000, q: "" });
});
