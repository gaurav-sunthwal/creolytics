import { CATEGORIES, CITIES, LANGUAGES } from "../data/mock/options.ts";
import type { ClientCreator, Filters, Sort } from "../types/index.ts";

export const noFilters: Filters = {
  q: "", category: "", city: "", tier: "", language: "", gender: "",
  minFollowers: null, maxFollowers: null, minViews: null, minEngagement: null, maxFake: null, minQuality: null,
  minPrice: null, maxPrice: null, rising: false, recent: false, clear: false, joined: false,
};

const CITY_ALIASES: Record<string, string> = { bangalore: "Bengaluru", bombay: "Mumbai", calcutta: "Kolkata", madras: "Chennai", cochin: "Kochi" };
const CATEGORY_ALIASES: Record<string, string> = { tech: "Tech", technology: "Tech", gym: "Fitness", makeup: "Beauty", skincare: "Beauty", money: "Finance", parents: "Parenting", funny: "Comedy", foodie: "Food", style: "Fashion" };
const FILLER = new Set(["creator", "creators", "influencer", "influencers", "in", "from", "with", "and", "the", "who", "a", "for", "speaking", "based", "on", "instagram", "near", "of", "me", "find", "show", "reel", "reels", "per", "under", "below"]);

const amount = (n: string, unit = "") => Number(n.replace(/,/g, "")) * ({ k: 1e3, l: 1e5, lakh: 1e5, m: 1e6 }[unit.toLowerCase()] ?? 1);
const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();

/** Turns "fitness creators in Pune under ₹10K" into filters. Words it doesn't know stay in `q`. */
export function parseQuery(text: string): Partial<Filters> {
  const out: Partial<Filters> = {};
  const NUM = String.raw`(₹|rs\.?\s*)?\s*(\d[\d,]*\.?\d*)\s*(k|l|lakh|m)?\b(\s*followers)?`;
  // A number followed by "followers" is an audience size. Every other number is a price.
  const take = (words: string, followers: "minFollowers" | "maxFollowers", price: "minPrice" | "maxPrice") => {
    text = text.replace(new RegExp(String.raw`\b(?:${words})\s*${NUM}`, "gi"), (_, _sign, n, unit, isFollowers) => {
      out[isFollowers ? followers : price] = amount(n, unit);
      return " ";
    });
  };
  take("under|below|less than|up to|max", "maxFollowers", "maxPrice");
  take("over|above|more than|at least|min", "minFollowers", "minPrice");
  text = text.replace(/\btier[\s-]?2\b/gi, () => ((out.tier = "Tier 2"), " "));

  const rest = text.split(/\s+/).filter((word) => {
    const w = word.toLowerCase().replace(/[.,]$/, "");
    if (!w || FILLER.has(w)) return false;
    const city = CITIES.find(same(w)) ?? CITY_ALIASES[w];
    const category = CATEGORIES.find(same(w)) ?? CATEGORY_ALIASES[w];
    const language = LANGUAGES.find(same(w));
    if (city) out.city = city;
    else if (category) out.category = category;
    else if (language) out.language = language;
    else if (w === "metro") out.tier = "Metro";
    else if (["female", "women", "woman"].includes(w)) out.gender = "Female";
    else if (["male", "men", "man"].includes(w)) out.gender = "Male";
    else if (w === "rising") out.rising = true;
    else if (w === "verified") out.recent = true;
    else return true;
    return false;
  });
  out.q = rest.join(" ");
  return out;
}

const SORTS: Record<Sort, (a: ClientCreator, b: ClientCreator) => number> = {
  // Good records first, with a nudge for recently checked and fast-growing creators.
  relevance: (a, b) => weight(b) - weight(a),
  followers: (a, b) => b.followers - a.followers,
  engagement: (a, b) => (b.engagementRate ?? -1) - (a.engagementRate ?? -1),
  quality: (a, b) => (b.qualityScore ?? -1) - (a.qualityScore ?? -1),
  price: (a, b) => a.ratePerReel - b.ratePerReel,
  newest: (a, b) => b.addedAt - a.addedAt,
};
// A creator with no score ranks as average, not as bad.
const weight = (c: ClientCreator) => (c.qualityScore ?? 60) + c.lastVerifiedAt / 86_400_000 / 4 + (c.isRising ? 6 : 0);

/** Typed words are matched only against what the client can already see, so search can't confirm a hidden handle. */
export function searchCreators(creators: ClientCreator[], f: Filters, sort: Sort, now: number) {
  const parsed = parseQuery(f.q);
  const filters = { ...f, ...Object.fromEntries(Object.entries(parsed).filter(([k, v]) => k === "q" || v)) } as Filters;
  const words = filters.q.toLowerCase().split(/[\s@._]+/).filter(Boolean);
  // An unknown number never passes a filter on it.
  const min = (value: number | null, limit: number | null) => limit === null || (value !== null && value >= limit);
  const max = (value: number | null, limit: number | null) => limit === null || (value !== null && value <= limit);
  return creators
    .filter((c) => {
      const text = [c.name, c.handle, c.category, c.city, ...c.languages].join(" ").toLowerCase().split(/[\s@._]+/);
      return (
        words.every((w) => text.some((t) => t.startsWith(w))) &&
        (!filters.category || c.category === filters.category) &&
        (!filters.city || c.city === filters.city) &&
        (!filters.tier || c.tier === filters.tier) &&
        (!filters.language || c.languages.includes(filters.language)) &&
        (!filters.gender || c.gender === filters.gender) &&
        min(c.followers, filters.minFollowers) && max(c.followers, filters.maxFollowers) &&
        min(c.avgReelViews, filters.minViews) &&
        min(c.engagementRate, filters.minEngagement) &&
        max(c.fakeFollowerPct, filters.maxFake) &&
        min(c.qualityScore, filters.minQuality) &&
        min(c.ratePerReel, filters.minPrice) && max(c.ratePerReel, filters.maxPrice) &&
        (!filters.clear || (c.fakeFollowerPct ?? 100) <= 15) &&
        (!filters.rising || c.isRising) &&
        (!filters.recent || now - c.lastVerifiedAt <= 30 * 86_400_000)
      );
    })
    .sort(SORTS[sort]);
}
