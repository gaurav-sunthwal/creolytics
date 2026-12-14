import type { Creator, CreatorStatus, Gender, SampleProfile } from "../../types/index.ts";
import { profileStats, random } from "../../lib/instagram.ts";
import { CATEGORIES, CITIES, CITY_INFO, LANGUAGES } from "./options.ts";
import { analystRows } from "./team.ts";

// Invented people. First and last names are paired at random, and every email uses the reserved .example domain.
const FIRST: Record<"Female" | "Male", string[]> = {
  Female: ["Riddhi", "Zoya", "Kiara", "Trisha", "Elina", "Noor", "Maitreyi", "Anvi", "Saanvi", "Ira", "Pihu", "Tanvika", "Myra", "Charvi", "Ojasvi", "Navya", "Ruhani", "Vidhi", "Aarohi", "Kavni", "Dhriti", "Prisha", "Jiya", "Mahika", "Samaira", "Nitara", "Yashvi", "Aadhya", "Ishani", "Rumi"],
  Male: ["Kabir", "Karthik", "Mihir", "Aarav", "Vihaan", "Reyansh", "Advait", "Ishaan", "Dhruv", "Arnav", "Rudra", "Atharv", "Neel", "Samar", "Yuvan", "Ayaan", "Devansh", "Kian", "Parth", "Ranveer", "Shaurya", "Tejas", "Veer", "Zayan", "Aryan", "Hriday", "Jai", "Laksh", "Om", "Pranit"],
};
const LAST = ["Malvankar", "Anand", "Sethuraman", "Dalvi", "Gogoi", "Lakhotia", "Jhaveri", "Vaidya", "Solanki", "Merani", "Kuttan", "Bhowmick", "Chadha", "Dhingra", "Easwaran", "Furtado", "Ghoshal", "Hegde", "Iyengar", "Joglekar", "Kalra", "Lohia", "Menon", "Nambiar", "Oberoi", "Pathare", "Qureshi", "Raizada", "Sahni", "Tiwari"];
const WORDS: Record<string, string[]> = {
  Fashion: ["drapes", "layers", "fits", "edit"], Beauty: ["softglam", "skinnotes", "kohl", "glow"],
  Food: ["plates", "tadka", "eats", "thali"], Tech: ["unboxed", "specs", "builds", "gadgets"],
  Travel: ["trails", "offbeat", "maps", "roams"], Fitness: ["lifts", "moves", "reps", "runs"],
  Finance: ["paisa", "sips", "ledger", "budgets"], Comedy: ["skits", "punch", "nautanki", "bits"],
  Parenting: ["tinysteps", "nest", "lunchbox", "playtime"], Gaming: ["plays", "respawn", "squad", "clutch"],
  Education: ["explains", "notes", "class", "learns"], Lifestyle: ["days", "slowhome", "diaries", "corner"],
};
/** Rough rupees per reel view. Finance and tech audiences cost more to reach than comedy. */
const PER_VIEW: Record<string, number> = { Fashion: 0.52, Beauty: 0.55, Food: 0.42, Tech: 0.7, Travel: 0.48, Fitness: 0.5, Finance: 0.85, Comedy: 0.32, Parenting: 0.58, Gaming: 0.36, Education: 0.6, Lifestyle: 0.45 };
const NOTES = ["Replies fastest on WhatsApp after 6 pm.", "Prefers two-reel packages.", "Needs the product a week before the shoot.", "Open to barter for long-term work.", "Manager handles contracts.", "Wants script approval within 2 days."];
const REJECTIONS = ["Reel rate is missing from the DM screenshot.", "Engagement looks bought. Likes jump on every third post.", "The account changed its handle. Add the new one."];

export const CREATOR_COUNT = 120;
/** The last record is the same person as this one under a slightly different handle, for the merge tool. */
const TWIN_OF = 33;
const DAY = 86_400_000;

/** The same list on every call. Only the dates move with `now`, so the demo always looks current. */
export function mockCreators(now: number): (Creator & SampleProfile)[] {
  const used = new Set<string>();
  const creators: (Creator & SampleProfile)[] = Array.from({ length: CREATOR_COUNT }, (_, i) => {
    const r = random(`creator-${i}`);
    const gender: Gender = i % 40 === 17 ? "Non-binary" : r() < 0.56 ? "Female" : "Male";
    const names = FIRST[gender === "Non-binary" ? (i % 2 ? "Female" : "Male") : gender];
    const first = names[i % names.length];
    const last = LAST[(i * 7 + Math.floor(i / 30)) % LAST.length];
    const category = CATEGORIES[i % CATEGORIES.length];
    const word = WORDS[category][Math.floor(r() * 4)];
    let handle = `${first}.${word}`.toLowerCase();
    if (used.has(handle)) handle = `${first}${last[0]}.${word}`.toLowerCase();
    if (used.has(handle)) handle = `${first}.${last}.${word}`.toLowerCase();
    used.add(handle);
    // Every second fitness creator is in Pune, so the search on the home page always has matches.
    const inPune = category === "Fitness" && i % 24 === 17;
    const city = inPune ? "Pune" : CITIES[Math.floor(r() * CITIES.length)];
    const regional = CITY_INFO[city].language;
    const languages = [...new Set([r() < 0.8 ? "Hindi" : "English", regional, ...(r() < 0.45 ? ["English"] : [])])];
    if (r() < 0.08) languages.push(LANGUAGES[Math.floor(r() * LANGUAGES.length)]);

    const stats = profileStats(handle);
    const rate = Math.max(1500, stats.avgReelViews * PER_VIEW[category] * (0.75 + r() * 0.6) * (CITY_INFO[city].tier === "Metro" ? 1.08 : 0.88));
    const ratePerReel = Math.round(rate / 500) * 500;
    const status: CreatorStatus = i < 6 ? "pending" : i === 6 ? "changes" : i % 13 === 8 ? "rejected" : i === 50 ? "inactive" : "live";
    const ageDays = i < 7 ? 0.1 + i * 0.22 : 0.7 * (i - 6) ** 1.15 + r() * 0.3;
    const addedAt = now - ageDays * DAY;
    const analyst = analystRows[i % analystRows.length].name;
    return {
      id: `cr_${String(i + 1).padStart(3, "0")}`,
      name: `${first} ${last}`, handle, category, city, tier: CITY_INFO[city].tier, languages: [...new Set(languages)], gender,
      ...stats,
      ratePerReel,
      ratePerStory: r() < 0.08 ? 0 : Math.max(500, Math.round((ratePerReel * (0.28 + r() * 0.1)) / 500) * 500),
      email: `collab@${handle.replace(/\./g, "")}.example`,
      phone: `+91 ${Math.floor(50000 + r() * 9999)} ${Math.floor(10000 + r() * 89999)}`,
      verifiedBy: analyst,
      // Older records have mostly been checked again. The rest feed the re-verify queue.
      lastVerifiedAt: r() < 0.72 ? Math.max(addedAt, now - r() * 40 * DAY) : addedAt,
      addedAt, status,
      isRising: stats.followerGrowth30d >= 8 && stats.followers < 300_000,
      notes: NOTES[Math.floor(r() * NOTES.length)],
      dmProof: "Rates quoted in an Instagram DM. Screenshot saved.",
      reviewComment: status === "rejected" ? REJECTIONS[i % REJECTIONS.length] : status === "changes" ? "Story rate looks too high for this reach. Please confirm it with the creator." : undefined,
      decidedAt: status === "pending" ? undefined : Math.min(now - 60_000, addedAt + (2 + r() * 9) * 3_600_000),
    };
  });
  const twin = creators[TWIN_OF];
  creators[CREATOR_COUNT - 1] = {
    ...twin, id: creators[CREATOR_COUNT - 1].id, handle: `${twin.handle}_`, verifiedBy: analystRows[3].name,
    followers: twin.followers - 300, addedAt: now - 70 * DAY, lastVerifiedAt: now - 70 * DAY, decidedAt: now - 69.8 * DAY,
  };
  return creators;
}
