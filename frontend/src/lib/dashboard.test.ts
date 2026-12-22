import assert from "node:assert/strict";
import { test } from "node:test";
import { matchesCreator, nextSort, shortlistCost, sortCreators } from "./dashboard.ts";

const creators = [
  { followers: 21, avgReelViews: null, engagementRate: 0, followerGrowth30d: -2, ratePerReel: 0 },
  { followers: 34, avgReelViews: 50, engagementRate: null, followerGrowth30d: null, ratePerReel: 5000 },
  { followers: 55, avgReelViews: 0, engagementRate: 2, followerGrowth30d: 8, ratePerReel: 1000 },
];

test("dashboard prioritises the lowest known rate, reverses, then restores the server order", () => {
  const first = nextSort(undefined, "ratePerReel");
  const second = nextSort(first, "ratePerReel");
  const third = nextSort(second, "ratePerReel");
  assert.deepEqual(sortCreators(creators, first).map(c => c.ratePerReel), [1000, 5000, 0]);
  assert.deepEqual(sortCreators(creators, second).map(c => c.ratePerReel), [5000, 1000, 0]);
  assert.equal(third, undefined);
  assert.deepEqual(sortCreators(creators, third).map(c => c.ratePerReel), [0, 5000, 1000]);
});

test("dashboard keeps missing metrics last and preserves zero and negative readings", () => {
  const views = nextSort(undefined, "avgReelViews");
  assert.deepEqual(sortCreators(creators, views).map(c => c.avgReelViews), [50, 0, null]);
  assert.deepEqual(sortCreators(creators, nextSort(views, "avgReelViews")).map(c => c.avgReelViews), [0, 50, null]);
  const growth = nextSort(views, "followerGrowth30d");
  assert.deepEqual(sortCreators(creators, growth).map(c => c.followerGrowth30d), [8, -2, null]);
});

test("unlocked search accepts a handle with or without @ and terms in any order", () => {
  const person = { name: "Aditi", handle: "aditi.fit", category: "Fitness", city: "Pune" };
  assert.ok(matchesCreator(person, "PUNE   @Aditi.fit"));
  assert.ok(matchesCreator(person, "aditi.fit Fitness"));
  assert.ok(matchesCreator(person, ""));
  assert.equal(matchesCreator(person, "Mumbai fitness"), false);
});

test("shortlist totals include only accessible positive quotes and distinguish no rates from zero", () => {
  const missing = [
    { unlocked: false, ratePerReel: 3000 },
    { unlocked: true, ratePerReel: null },
    { unlocked: true, ratePerReel: 0 },
  ];
  assert.deepEqual(shortlistCost(missing), { priced: [], subtotal: null });
  const quotes = [{ unlocked: true, ratePerReel: 7500 }, { unlocked: true, ratePerReel: 2500 }];
  assert.deepEqual(shortlistCost([...quotes, ...missing]), { priced: quotes, subtotal: 10000 });
});
