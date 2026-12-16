import assert from "node:assert/strict";
import { test } from "node:test";
import { costPerThousand, planCampaign } from "./plan.ts";

const c = (id: string, ratePerReel: number, views: number | null, engagementRate: number | null = 4, fakeFollowerPct: number | null = 5) =>
  ({ id, ratePerReel, medianViews: null, avgReelViews: views, engagementRate, fakeFollowerPct });
const ids = (plan: { picks: { id: string }[] }) => plan.picks.map((p) => p.id);

test("picks the best value within the budget", () => {
  const plan = planCampaign([c("dear", 9000, 9000), c("cheap", 5000, 50_000), c("ok", 5000, 10_000), c("big", 50_000, 900_000)], 10_000, "views");
  assert.deepEqual(ids(plan), ["cheap", "ok"]);
  assert.deepEqual([plan.spent, plan.views, plan.perThousand], [10_000, 60_000, 167]);
});

test("spreads the budget, but still suggests one creator when only one fits", () => {
  assert.deepEqual(ids(planCampaign([c("star", 9000, 90_000), c("a", 4000, 20_000), c("b", 4000, 20_000)], 10_000, "views")), ["a", "b"]);
  assert.deepEqual(ids(planCampaign([c("star", 9000, 90_000)], 10_000, "views")), ["star"]);
});

test("installs favour an audience that reacts", () => {
  const two = [c("watched", 5000, 20_000, 1), c("loved", 5000, 15_000, 6)];
  assert.equal(ids(planCampaign([...two], 5000, "views"))[0], "watched");
  assert.equal(ids(planCampaign([...two], 5000, "installs"))[0], "loved");
});

test("leaves out creators with no price, no views or many fake followers", () => {
  assert.deepEqual(ids(planCampaign([c("free", 0, 9000), c("unknown", 1000, null), c("fake", 1000, 9000, 4, 40)], 10_000, "views")), []);
  assert.equal(costPerThousand(c("x", 0, 9000)), null);
});
