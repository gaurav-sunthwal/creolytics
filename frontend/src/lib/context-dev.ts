import { cacheLife } from "next/cache";
import { accountsFrom, fromInstagram, fromLinkedIn, fromX, fromYouTube, PLATFORMS, type Account, type InstagramPage, type Platform, type SocialProfile } from "@/lib/social";

/** One call to context.dev. Server only, because it sends the API key. Each successful call costs one credit. */
export const scrape = (key: string, body: object) =>
  fetch("https://api.context.dev/v1/web/scrape", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });

export const instagramProfile = (handle: string) => ({
  url: `https://www.instagram.com/${handle}/`,
  formats: { parse: true },
  parseParams: { type: "prebuilt", parser: "instagram-profile" },
});

export type Lookup = { ok: true; profile: SocialProfile; readAt: string } | { ok: false; reason: "missing" | "private" };

// shortcut: counts per server, so several servers allow several times this. Move to a shared store with a limit per visitor before real traffic.
const HOURLY_LIMIT = 60;
let recent: number[] = [];

const DAY = 86_400_000;

/** Our own API, for Look up's saved results. Null when it isn't set up or can't answer. */
async function ourApi<T>(path: string, init: RequestInit, timeout: number): Promise<T | null> {
  const url = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  const key = process.env.LOOKUP_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}${path}`, { ...init, headers: { "X-Lookup-Key": key, "Content-Type": "application/json" }, cache: "no-store", signal: AbortSignal.timeout(timeout) });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    return res.status === 204 ? null : await res.json();
  } catch (error) {
    console.error(`Our API failed on ${path}:`, error);
    return null;
  }
}

/** The saved copy from our database if it is under a day old. Otherwise reads the page, which costs a credit, and saves it for everyone. */
export async function lookupProfile(platform: Platform, handle: string): Promise<Lookup> {
  "use cache: remote";
  // Our database keeps the day's copy; this only saves asking it on every visit.
  cacheLife({ stale: 300, revalidate: 3600, expire: 43_200 });

  const path = `/lookups/${platform}/${encodeURIComponent(handle)}`;
  const saved = await ourApi<{ result: Lookup; readAt: string }>(path, {}, 8000);
  const age = saved ? Date.now() - Date.parse(saved.readAt) : Infinity;
  if (saved && age < DAY) return saved.result;
  try {
    const readAt = new Date().toISOString();
    const result = await readProfile(platform, handle, readAt);
    await ourApi(path, { method: "PUT", body: JSON.stringify({ result, readAt }) }, 8000);
    return result;
  } catch (error) {
    // Yesterday's numbers beat an error. Instagram's picture links stop working after about three days, so no older than two.
    if (saved && age < 2 * DAY) return saved.result;
    throw error;
  }
}

/** The API key, counted against the hourly limit. Call it once per paid request. */
function spendKey(): string {
  const key = process.env.CONTEXT_DEV_API_KEY;
  if (!key) throw new Error("CONTEXT_DEV_API_KEY is not set");
  const now = Date.now();
  recent = recent.filter((t) => now - t < 3_600_000);
  if (recent.length >= HOURLY_LIMIT) throw new Error("Hourly lookup limit reached");
  recent.push(now);
  return key;
}

/** Other accounts on the same site with a similar name, from a web search. A search costs two credits, so each answer is kept for a day. */
export async function similarAccounts(platform: Platform, handle: string): Promise<Account[]> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 86_400, expire: 172_800 });

  return (await searchWeb(platform, handle, onSite(platform), 20)).filter((a) => a.handle !== handle);
}

/** Creators anywhere on a site, for a search such as "Fitness influencer Bengaluru". Costs up to 10 credits on Instagram and 20 on LinkedIn, so each answer is kept for a day. */
export async function findAccounts(platform: Platform, query: string): Promise<Account[]> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 86_400, expire: 172_800 });

  if (platform === "youtube") {
    // YouTube's own search is free and has every channel's subscribers, but only so many a day. After that, the web search below.
    const channels = await ourApi<{ handle: string; name: string; followers: number | null }[]>(`/youtube-channels?q=${encodeURIComponent(query)}`, {}, 20_000);
    if (channels) return channels.map((c) => ({ ...c, platform, private: false, followers: c.followers === null ? null : SHORT.format(c.followers) }));
    query += " YouTube channel";
  }
  // Web results for LinkedIn are mostly companies and jobs. The people index has only people, with their city.
  const found = await (platform === "linkedin" ? searchWeb(platform, query, { id: "people" }, 20) : searchWeb(platform, query, onSite(platform), 100));
  return found.filter((a) => !a.private);
}

const SHORT = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const onSite = (platform: Platform) => ({ id: "web", includeDomains: [new URL(PLATFORMS[platform].url).hostname.replace("www.", "")] });

async function searchWeb(platform: Platform, query: string, index: object, limit: number): Promise<Account[]> {
  const res = await fetch("https://api.context.dev/v1/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${spendKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, index, limit }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`context.dev search: ${res.status}`);
  return accountsFrom(platform, (await res.json()).results);
}

async function readProfile(platform: Platform, handle: string, readAt: string): Promise<Lookup> {
  const key = spendKey();
  const instagram = platform === "instagram";
  const res = await scrape(key, {
    ...(instagram ? instagramProfile(handle) : { url: PLATFORMS[platform].url + encodeURIComponent(handle), formats: { markdown: true }, markdownParams: { includeImages: true } }),
    maxAgeMs: 21_600_000,
  });
  const body = await res.json();
  const output = instagram ? body.parsed : body.markdown;
  if (output?.error_code === "NOT_FOUND") return { ok: false, reason: "missing" };
  if (!res.ok || !output?.success) throw new Error(`context.dev: ${res.status} ${body.error_code ?? output?.error_code}`);
  if (instagram && (output.data as InstagramPage).is_private) return { ok: false, reason: "private" };
  const profile = instagram ? fromInstagram(output.data)
    : platform === "youtube" ? fromYouTube(output.data, handle)
    : platform === "linkedin" ? fromLinkedIn(output.data, handle, body.metadata?.image)
    : fromX(output.data, handle);
  if (!profile) throw new Error(`Could not read the ${platform} page for ${handle}`);
  return { ok: true, profile, readAt };
}

export type Insights = { history: { day: string; followers: number }[]; checks: { label: string; ok: boolean | null; text: string }[] };

/** Saves this reading in our database and returns every reading so far with the audience checks. Null when our API can't answer. */
export async function lookupInsights(p: SocialProfile, readAt: string): Promise<Insights | null> {
  if (!p.followers) return null;
  const body = JSON.stringify({
    platform: p.platform, handle: p.handle, followers: p.followers, follows: p.following, readAt,
    posts: p.recent.flatMap((x) => (x.counted && x.at ? [{ at: x.at, views: x.views, likes: x.likes, comments: x.comments }] : [])),
  });
  // The free Render instance can take most of a minute to wake. Only two sections of the page wait for this.
  return ourApi<Insights>("/lookups", { method: "POST", body }, 60_000);
}
