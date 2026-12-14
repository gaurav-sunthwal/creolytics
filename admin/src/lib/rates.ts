import type { Benchmark, Creator } from "../types/index.ts";

type Rated = Pick<Creator, "category" | "status" | "avgReelViews" | "ratePerReel" | "followers">;

export const BANDS: [label: string, min: number, max: number][] = [
  ["5K to 25K", 0, 25e3], ["25K to 50K", 25e3, 5e4], ["50K to 1L", 5e4, 1e5], ["1L to 5L", 1e5, 5e5], ["Over 5L", 5e5, Infinity],
];
const bandOf = (followers: number) => BANDS.find(([, , max]) => followers < max)!;
const average = (n: number[]) => n.reduce((sum, x) => sum + x, 0) / n.length;
/** Price per view, for creators whose reel views are known. */
const perViewRates = (creators: Rated[]) => creators.flatMap((c) => (c.avgReelViews ? [c.ratePerReel / c.avgReelViews] : []));
const tidy = (n: number) => Math.max(500, Math.round(n / 500) * 500);

/** Typical reel price for a view count: the middle half of what creators in that category charge per view. */
export function estimateRate(creators: Rated[], category: string, views: number): [low: number, high: number] | null {
  const perView = perViewRates(creators.filter((c) => c.category === category && c.status === "live")).sort((a, b) => a - b);
  if (!perView.length || !(views > 0)) return null;
  const at = (q: number) => perView[Math.round((perView.length - 1) * q)];
  return [tidy(at(0.25) * views), tidy(at(0.75) * views)];
}

/** How a creator's reel rate compares with others in the same category and follower band. */
export function benchmark(creators: Rated[], c: Rated): Benchmark | null {
  const live = creators.filter((x) => x.status === "live" && x.category === c.category);
  const [label, min, max] = bandOf(c.followers);
  const band = live.filter((x) => x.followers >= min && x.followers < max);
  // Fewer than three creators is not a benchmark, so compare with the whole category on cost per view instead.
  if (band.length >= 3) {
    const avg = average(band.map((x) => x.ratePerReel));
    return { label: `${c.category}, ${label} followers`, average: tidy(avg), diffPct: Math.round((c.ratePerReel / avg - 1) * 100), sample: band.length };
  }
  const perView = perViewRates(live);
  if (perView.length < 3 || !c.avgReelViews) return null;
  const avg = average(perView) * c.avgReelViews;
  return { label: `${c.category} creators with similar reel views`, average: tidy(avg), diffPct: Math.round((c.ratePerReel / avg - 1) * 100), sample: perView.length };
}

/** Average reel rate by audience size: typical views for that size, at the category's usual price per view. */
export function ratesByBand(creators: Rated[], category: string) {
  const live = creators.filter((c) => c.status === "live" && c.avgReelViews);
  const perView = average(perViewRates(live.filter((c) => c.category === category)));
  return BANDS.flatMap(([label, min, max]) => {
    const band = live.filter((c) => c.followers >= min && c.followers < max);
    if (!band.length || Number.isNaN(perView)) return [];
    const views = average(band.map((c) => c.avgReelViews ?? 0));
    return [{ label, views: Math.round(views), rate: tidy(views * perView) }];
  });
}

/** The free calculator: the category's usual price for these views, nudged by city tier and audience size. */
export function estimateCampaign(creators: Rated[], input: { category: string; tier: "Metro" | "Tier 2"; followers: number; views: number }) {
  const base = estimateRate(creators, input.category, input.views);
  if (!base || !(input.followers > 0)) return null;
  const tier = input.tier === "Metro" ? 1.08 : 0.88;
  // A bigger name adds a little, up to 15%, even when the views are the same.
  const size = Math.min(1.15, Math.max(0.95, 0.75 + Math.log10(input.followers) * 0.05));
  const reel = base.map((n) => tidy(n * tier * size)) as [number, number];
  return { reel, story: reel.map((n) => tidy(n * 0.33)) as [number, number] };
}
