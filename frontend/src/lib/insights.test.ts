import assert from "node:assert/strict";
import { test } from "node:test";
import type { Analysis, ClientCreator } from "../types/index.ts";
import { findings, lastDays, level, rangesFor } from "./insights.ts";

const creator = (p: object = {}) => ({ medianViews: 90_000, engagementRate: 1, usual: { views: 30_000, engagement: 2 }, followerGrowth30d: null, isRising: false, ...p }) as ClientCreator;
const analysis = (p: object = {}) => ({ posts: 20, ads: 2, postsPerWeek: 2, trendPct: null, history: [], ...p }) as unknown as Analysis;

test("findings say only what the numbers support", () => {
  assert.deepEqual(findings(creator(), analysis()).map((f) => [f.good, f.title]), [[true, "Strong views"], [false, "Few reactions"]]);
  assert.deepEqual(findings(creator({ medianViews: null, engagementRate: null, usual: null }), analysis({ postsPerWeek: null })), []);
  assert.deepEqual(findings(creator({ medianViews: 30_000, engagementRate: 2, adViews: 500, normalViews: 1000 }), analysis({ ads: 8, trendPct: -40, postsPerWeek: 0.5 })).map((f) => f.title), ["Views are falling", "Paid posts get fewer views", "Many paid posts", "Posts rarely"]);
});

test("level", () => assert.deepEqual([level(5, 4), level(4, 4), level(3, 4), level(null, 4), level(3, 0)], ["above", "usual", "below", null, null]));

test("growth ranges appear as the history gets long enough", () => {
  const days = (n: number) => Array.from({ length: n }, (_, i) => ({ day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), followers: i }));
  assert.deepEqual([0, 10, 60, 120, 300].map((n) => rangesFor(days(n)).map(([l]) => l).join(" ")), ["", "1M", "1M 3M", "1M 3M 6M", "1M 3M 6M 1Y"]);
  assert.equal(lastDays(days(100), 30).length, 31);
});
