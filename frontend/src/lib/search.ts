import { CATEGORIES, CITIES, LANGUAGES } from "../config/options.ts";
import type { Filters } from "../types/index.ts";
import type { Platform } from "./social.ts";

export const noFilters: Filters = {
  q: "", category: "", city: "", tier: "", language: "", gender: "",
  minFollowers: null, maxFollowers: null, minViews: null, minEngagement: null, maxFake: null, minQuality: null,
  minPrice: null, maxPrice: null, rising: false, recent: false, clear: false, joined: false,
  platform: "", caption: "", bio: "", postedWithin: null, hasEmail: false, hasPhone: false, minGrowth: null, brand: "", noBrand: "", barter: false,
};

const CITY_ALIASES: Record<string, string> = { bangalore: "Bengaluru", bombay: "Mumbai", calcutta: "Kolkata", madras: "Chennai", cochin: "Kochi", poona: "Pune" };
const CATEGORY_ALIASES: Record<string, string> = { tech: "Tech", technology: "Tech", gym: "Fitness", makeup: "Beauty", skincare: "Beauty", money: "Finance", parents: "Parenting", funny: "Comedy", foodie: "Food", style: "Fashion",
  cooking: "Food", recipes: "Food", gadgets: "Tech", health: "Fitness", business: "Finance", career: "Education", entertainment: "Comedy", vlogs: "Lifestyle", music: "Music & dance", dance: "Music & dance" };
const FILLER = new Set(["creator", "creators", "influencer", "influencers", "in", "from", "with", "and", "the", "who", "a", "for", "speaking", "based", "on", "instagram", "near", "of", "me", "find", "show", "reel", "reels", "per", "under", "below",
  "i", "we", "want", "need", "looking", "search", "get", "give", "please", "some", "any", "is", "are", "that", "which", "to", "my", "our", "an", "new", "good", "best", "top", "people", "followers", "follower", "budget", "&"]);

// Words short enough to be one letter from a real name (Suraj and Surat, Kapur and Kanpur) are only corrected from this list.
const MISSPELT: Record<string, string> = { dehli: "delhi", delih: "delhi", mubai: "mumbai", telgu: "telugu", beuty: "beauty", fasion: "fashion", travl: "travel", foood: "food" };
const NAMES = new Set(["marathe"]);
const KNOWN = [...CITIES, ...CATEGORIES, ...LANGUAGES, ...Object.keys(CITY_ALIASES), ...Object.keys(CATEGORY_ALIASES),
  "creator", "creators", "influencer", "influencers", "followers", "speaking", "female", "rising", "verified"].map((w) => w.toLowerCase());

/** Letters to add, drop, change or swap to turn one word into the other. */
function edits(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i || j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/** "fitnes" becomes "fitness". A handle, a name or a word it isn't sure about comes back as typed. */
function correct(word: string) {
  const w = word.toLowerCase().replace(/[.,?!]$/, "");
  if (MISSPELT[w]) return MISSPELT[w];
  if (!/^[a-z]{6,}$/.test(w) || KNOWN.includes(w) || FILLER.has(w) || NAMES.has(w)) return word;
  const [best] = KNOWN.filter((k) => k[0] === w[0]).map((k) => ({ k, n: edits(w, k) })).sort((a, b) => a.n - b.n);
  return best && best.n <= (w.length < 8 ? 1 : 2) ? best.k : word;
}

const amount = (n: string, unit = "") => Number(n.replace(/,/g, "")) * ({ k: 1e3, t: 1e3, l: 1e5, m: 1e6, c: 1e7 }[unit[0]?.toLowerCase()] ?? 1);
const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();

const WORDS: { key: string; label: string; kind: "City" | "Category" | "Language" }[] = [
  ...CITIES.map((label) => ({ key: label, label, kind: "City" as const })), ...CATEGORIES.map((label) => ({ key: label, label, kind: "Category" as const })),
  ...LANGUAGES.map((label) => ({ key: label, label, kind: "Language" as const })),
  ...Object.entries(CITY_ALIASES).map(([key, label]) => ({ key, label, kind: "City" as const })), ...Object.entries(CATEGORY_ALIASES).map(([key, label]) => ({ key, label, kind: "Category" as const })),
].map((w) => ({ ...w, key: w.key.toLowerCase() }));

/** Ways to finish the last word: "fitness in pu" offers "fitness in Pune". */
export function completions(text: string) {
  const last = /\S+$/.exec(text)?.[0] ?? "";
  const w = last.toLowerCase();
  if (w.length < 2 || FILLER.has(w)) return [];
  const fixed = correct(last).toLowerCase();
  const found = WORDS.filter((x) => (x.key.startsWith(w) || x.key === fixed) && x.label.toLowerCase() !== w);
  return [...new Map(found.map((x) => [x.label, { label: x.label, kind: x.kind, text: text.slice(0, -last.length) + x.label }])).values()].slice(0, 4);
}

/** What to ask a site for, from the filters it can understand. Empty when there is nothing to look for. */
export function siteQuery(f: Filters, site: Platform) {
  const about = [f.language, f.category, f.q.trim()].filter(Boolean);
  // The word that best finds people on each site. YouTube's own search needs none beside a topic.
  const who = { instagram: "influencer", linkedin: "content creator", x: "creator", youtube: about.length ? "" : "vlogs" }[site];
  return about.length || f.city ? [...about, who, f.city].filter(Boolean).join(" ") : "";
}

/** Turns "fitness creators in Pune under ₹10K" into filters. Small spelling mistakes are fine. Words it doesn't know stay in `q`. */
export function parseQuery(text: string): Partial<Filters> {
  const out: Partial<Filters> = {};
  text = text.replace(/\S+/g, correct);
  const NUM = String.raw`(₹|rs\.?\s*)?\s*(\d[\d,]*\.?\d*)\s*(k|thousand|l|lakhs?|lacs?|m|million|cr|crores?)?\b(\s*followers?\b)?`;
  // A number followed by "followers" is an audience size. Every other number is a price.
  const take = (words: string, followers: "minFollowers" | "maxFollowers", price: "minPrice" | "maxPrice") => {
    text = text.replace(new RegExp(String.raw`\b(?:${words})\s*${NUM}`, "gi"), (_, _sign, n, unit, isFollowers) => {
      out[isFollowers ? followers : price] = amount(n, unit);
      return " ";
    });
  };
  take("under|below|less than|up ?to|max|budget(?: of)?", "maxFollowers", "maxPrice");
  take("over|above|more than|at least|min", "minFollowers", "minPrice");
  text = text.replace(/\btier[\s-]?2\b/gi, () => ((out.tier = "Tier 2"), " "));

  const rest = text.split(/\s+/).filter((word) => {
    const w = word.toLowerCase().replace(/[.,?!]$/, "");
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

