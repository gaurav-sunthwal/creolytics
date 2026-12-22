import assert from "node:assert/strict";
import { test } from "node:test";
import { demoQuery, matchesDemo } from "./discover-demo.ts";
import { profileKit, services } from "./media-kit.ts";
import { noFilters, parseQuery } from "./search.ts";

test("Discover and Jai's kit share the same sample", () => {
  const { person, kit } = demoQuery.initialData;
  assert.equal(person.price, kit.rates.reel);
  assert.equal(person.medianViews, kit.values.formats?.[0].median);
  assert.equal(person.followers, kit.values.insights?.filter(r => r.platform === "Instagram").at(-1)?.followers);
  assert.equal(person.engagementRate, kit.values.formats?.[0].followerRate);
  assert.equal(demoQuery.queryFn().kit, kit);
});

test("Jai is pinned once and respects Discover filters without claiming verification", () => {
  for (const q of ["", "JAI", "Jai Sethuraman", "@jai.food.demo", "Food creators in Surat under ₹12K", "Gujarati"]) {
    assert.ok(matchesDemo({ ...noFilters, ...parseQuery(q) }, 1), q);
  }
  assert.ok(!matchesDemo(noFilters, 2));
  for (const filter of [{ q: "Isha" }, { joined: true }, { recent: true }, { maxFake: 12 }, { minQuality: 20 },
    { language: "Tamil" }, { city: "Mumbai" }, { category: "Finance" }, { maxPrice: 11999 }, { minViews: 28000 }, { minFollowers: 37000 }]) {
    assert.ok(!matchesDemo({ ...noFilters, ...filter }, 1));
  }
});

test("old records keep absent sections null, exclude estimates and never inherit the demo", () => {
  const empty = profileKit({ ratePerReel: 0, ratePerStory: 0 }, null);
  assert.ok(Object.values(empty.values).every(v => v === null));
  assert.equal(empty.verified, null);
  assert.equal(empty.updated, null);
  assert.deepEqual(services(empty), []);
  assert.deepEqual(profileKit({ ratePerReel: 16000, ratePerStory: 4000, estimated: ["rate.reel"] }, null).rates, { story: 4000 });
  assert.deepEqual(profileKit({ platform: "youtube", ratePerReel: 5000, ratePerStory: 0 }, null).rates, { youtube: 5000 });
});
