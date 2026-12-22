import type { ClientCreator } from "../types/index.ts";

export type Goal = "views" | "installs" | "sales";
type Candidate = Pick<ClientCreator, "id" | "ratePerReel" | "medianViews" | "avgReelViews" | "engagementRate" | "fakeFollowerPct" | "audience">;

export const MAX_PICKS = 8;
const MAX_FAKE = 25;

/** What one of their videos usually gets. The median, when we have it, so one viral post can't inflate it. */
export const usualViews = (c: Pick<ClientCreator, "medianViews" | "avgReelViews">) => c.medianViews ?? c.avgReelViews;

/** Rupees for every 1,000 usual views, or null when the price or the views are missing. */
export function costPerThousand(c: Pick<ClientCreator, "medianViews" | "avgReelViews" | "ratePerReel">) {
  const views = usualViews(c);
  return c.ratePerReel != null && c.ratePerReel > 0 && views ? Math.round((c.ratePerReel / views) * 1000) : null;
}

/**
 * Picks creators who fit the budget, best value first. See docs/logic/campaign-plan.md.
 * shortcut: a greedy pick, not the perfect mix. Good enough for up to 8 creators with rough prices.
 */
export function planCampaign<T extends Candidate>(creators: T[], budget: number, goal: Goal) {
  const usable = creators.filter((c): c is T & { ratePerReel: number } => c.ratePerReel != null && costPerThousand(c) !== null && c.ratePerReel <= budget && (c.fakeFollowerPct ?? 0) <= MAX_FAKE && c.audience !== "careful");
  const known = usable.flatMap((c) => c.engagementRate ?? []).sort((a, b) => a - b);
  const typical = known[Math.floor(known.length / 2)] ?? 1;
  // For installs and sales, an audience that reacts is worth more than one that only watches.
  const value = (c: T & { ratePerReel: number }) => (usualViews(c)! / c.ratePerReel) * (goal === "views" ? 1 : (c.engagementRate ?? typical) / typical);
  const ranked = usable.sort((a, b) => value(b) - value(a));

  const picks: T[] = [];
  let spent = 0;
  // First nobody takes more than half the budget, so one poor result can't sink the campaign. Then the rest is filled.
  for (const cap of [budget / 2, budget]) {
    for (const c of ranked) {
      if (picks.length === MAX_PICKS || (cap === budget && picks.length > 1)) break;
      if (!picks.includes(c) && c.ratePerReel <= cap && spent + c.ratePerReel <= budget) {
        picks.push(c);
        spent += c.ratePerReel;
      }
    }
  }
  const views = picks.reduce((sum, c) => sum + usualViews(c)!, 0);
  return { picks, spent, views, perThousand: views ? Math.round((spent / views) * 1000) : null };
}
