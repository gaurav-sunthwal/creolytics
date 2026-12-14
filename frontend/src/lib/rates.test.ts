import assert from "node:assert/strict";
import { test } from "node:test";
import { benchmark, estimateCampaign, estimateRate } from "./rates.ts";

const c = (ratePerReel: number, followers = 60_000, avgReelViews: number | null = 1000) => ({ category: "Food", status: "live" as const, avgReelViews, ratePerReel, followers });

test("rate range is the middle half of the category's price per view", () => {
  const rows = [c(1000), c(2000), c(3000), c(4000), c(5000)];
  assert.deepEqual(estimateRate(rows, "Food", 10_000), [20_000, 40_000]);
  assert.equal(estimateRate(rows, "Tech", 10_000), null);
  assert.equal(estimateRate(rows, "Food", 0), null);
});

test("benchmark compares with the same follower band, or cost per view when the band is thin", () => {
  assert.deepEqual(benchmark([c(8000), c(10_000), c(12_000)], c(8000)), { label: "Food, 50K to 1L followers", average: 10_000, diffPct: -20, sample: 3 });
  const thin = [c(1000, 5000), c(1000, 30_000), c(1000, 60_000)];
  assert.equal(benchmark(thin, c(4000, 60_000, 2000))?.diffPct, 100);
  assert.equal(benchmark([c(1000)], c(1000)), null);
  // Unknown reel views are left out, not counted as zero.
  assert.equal(benchmark([...thin, c(9000, 9_000_000, null)], c(4000, 60_000, 2000))?.diffPct, 100);
});

test("calculator: metros cost more than tier 2, bigger audiences add a little, bad input gives nothing", () => {
  const rows = [c(1000), c(2000), c(3000), c(4000), c(5000)];
  const at = (tier: "Metro" | "Tier 2", followers: number) => estimateCampaign(rows, { category: "Food", tier, followers, views: 50_000 })!;
  assert.ok(at("Metro", 80_000).reel[0] > at("Tier 2", 80_000).reel[0]);
  assert.ok(at("Metro", 2_000_000).reel[1] > at("Metro", 8_000).reel[1]);
  assert.ok(at("Metro", 80_000).story[1] < at("Metro", 80_000).reel[0]);
  assert.equal(estimateCampaign(rows, { category: "Food", tier: "Metro", followers: 0, views: 500 }), null);
});
