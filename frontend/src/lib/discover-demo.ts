import { medianViews, tableSamples } from "../components/marketing/samples.ts";
import { CITY_INFO } from "../config/options.ts";
import { kit } from "../app/creator-demo/sample.ts";
import type { Filters } from "../types/index.ts";

const jai = tableSamples.find(s => s.id === "jai")!;
const person = {
  ...jai, statsAt: Date.UTC(2026, 10, 30), engagementRate: jai.engagement, medianViews: medianViews(jai),
  avatar: "/portraits/jai.webp", handle: "@jai.food.demo", languages: ["Gujarati", "Hindi", "English"],
};

// Keep the complete illustrative record in its own query. It has no server ID,
// never enters a billable request and cannot overwrite any real creator.
export const demoQuery = {
  queryKey: ["discover-demo", person.id] as const,
  initialData: { person, kit },
  queryFn: () => ({ person, kit }),
  staleTime: Infinity,
};

export function matchesDemo(f: Filters, page: number) {
  if (page !== 1 || f.joined || f.recent || f.clear || f.rising || f.maxFake != null || f.minQuality != null) return false;
  const text = [person.name, person.handle, person.category, person.city, ...person.languages].join(" ").toLowerCase();
  return f.q.trim().toLowerCase().split(/\s+/).every(word => text.includes(word))
    && (!f.category || f.category === person.category)
    && (!f.city || f.city === person.city)
    && (!f.tier || f.tier === CITY_INFO[person.city].tier)
    && (!f.language || person.languages.includes(f.language))
    && (!f.gender || f.gender === "Male")
    && (f.minFollowers == null || person.followers >= f.minFollowers)
    && (f.maxFollowers == null || person.followers <= f.maxFollowers)
    && (f.minPrice == null || person.price >= f.minPrice)
    && (f.maxPrice == null || person.price <= f.maxPrice)
    && (f.minViews == null || person.medianViews >= f.minViews)
    && (f.minEngagement == null || person.engagementRate >= f.minEngagement);
}

// Only fields needed by the ordinary result row. This ID is local to the
// browser and excluded from server operations, including bulk selection.
export function exampleListing(unlocked: boolean) {
  return {
    ...person, id: "example:jai", example: true as const, unlocked, platform: "instagram",
    qualityScore: null, isRising: false, audience: null, joined: false, fakeFollowerPct: null,
    avgReelViews: person.medianViews, lastVerifiedAt: person.statsAt,
    ratePerReel: unlocked ? kit.rates.reel : null, ratePerStory: unlocked ? kit.rates.story : null,
  };
}
export type ExampleListing = ReturnType<typeof exampleListing>;
