import type { Analysis, ClientCreator } from "../types/index.ts";
import { num, pct } from "./format.ts";

export type Finding = { good: boolean; title: string; text: string };

/** How a number compares with what is usual for creators this size. */
export function level(value: number | null | undefined, usual: number | null | undefined) {
  if (value == null || !usual) return null;
  const times = value / usual;
  return times >= 1.25 ? "above" : times <= 0.75 ? "below" : "usual";
}

/** What a small business should notice first, in plain words. Every line comes from the numbers on the page. */
export function findings(c: ClientCreator, a: Analysis): Finding[] {
  const out: Finding[] = [];
  const add = (good: boolean, title: string, text: string) => out.push({ good, title, text });
  const views = level(c.medianViews, c.usual?.views);
  if (views === "above") add(true, "Strong views", `${num(c.medianViews!)} on a usual reel. Creators this size usually get ${num(c.usual!.views)}.`);
  if (views === "below") add(false, "Low views", `${num(c.medianViews!)} on a usual reel. Creators this size usually get ${num(c.usual!.views)}.`);
  const reacts = level(c.engagementRate, c.usual?.engagement);
  if (reacts === "above") add(true, "Followers react", `${pct(c.engagementRate)} like or comment, against a usual ${c.usual!.engagement}%.`);
  if (reacts === "below") add(false, "Few reactions", `${pct(c.engagementRate)} like or comment, against a usual ${c.usual!.engagement}%.`);
  if (a.trendPct != null && Math.abs(a.trendPct) >= 25) add(a.trendPct > 0, a.trendPct > 0 ? "Views are rising" : "Views are falling", `Newer reels get ${Math.abs(a.trendPct)}% ${a.trendPct > 0 ? "more" : "fewer"} views than older ones.`);
  if (c.adViews && c.normalViews) {
    const share = Math.round((c.adViews / c.normalViews) * 100);
    add(share >= 80, share >= 80 ? "Paid posts get watched" : "Paid posts get fewer views", `Their ads get ${share}% of the views of their other videos.`);
  }
  if (a.posts >= 10 && a.ads / a.posts > 0.3) add(false, "Many paid posts", `${a.ads} of their last ${a.posts} posts are paid, so yours may stand out less.`);
  if (a.postsPerWeek != null && a.postsPerWeek >= 3) add(true, "Posts often", `About ${a.postsPerWeek} posts a week.`);
  if (a.postsPerWeek != null && a.postsPerWeek < 1) add(false, "Posts rarely", "Less than one post a week.");
  if (c.isRising) add(true, "Growing fast", `${c.followerGrowth30d}% more followers in 30 days.`);
  return out;
}

export const RANGES = [["1M", 30], ["3M", 90], ["6M", 180], ["1Y", 365]] as const;

/** The ranges worth offering: each must show more than the one before it. */
export function rangesFor(history: Analysis["history"]) {
  if (!history.length) return [];
  const span = (Date.parse(history.at(-1)!.day) - Date.parse(history[0].day)) / 864e5;
  return RANGES.filter((_, i) => i === 0 || span > RANGES[i - 1][1]);
}

/** Readings from the last `days` days, counted back from the newest one. */
export const lastDays = (history: Analysis["history"], days: number) => history.filter((h) => Date.parse(history.at(-1)!.day) - Date.parse(h.day) <= days * 864e5);
