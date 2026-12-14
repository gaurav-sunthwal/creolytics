import { cacheLife } from "next/cache";
import { fromInstagram, fromX, fromYouTube, PLATFORMS, type InstagramPage, type Platform, type SocialProfile } from "@/lib/social";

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

export type Lookup = { ok: true; profile: SocialProfile } | { ok: false; reason: "missing" | "private" };

// shortcut: counts per server, so several servers allow several times this. Move to a shared store with a limit per visitor before real traffic.
const HOURLY_LIMIT = 60;
let recent: number[] = [];

/** Reads a public profile and keeps it for a day, so repeat visits cost nothing. Throws when the read fails, which is never cached. */
export async function lookupProfile(platform: Platform, handle: string): Promise<Lookup> {
  "use cache: remote";
  // Instagram's picture links stop working after about three days, so nothing may be kept longer than two.
  cacheLife({ stale: 300, revalidate: 86_400, expire: 172_800 });

  const key = process.env.CONTEXT_DEV_API_KEY;
  if (!key) throw new Error("CONTEXT_DEV_API_KEY is not set");
  const now = Date.now();
  recent = recent.filter((t) => now - t < 3_600_000);
  if (recent.length >= HOURLY_LIMIT) throw new Error("Hourly lookup limit reached");
  recent.push(now);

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
  const profile = instagram ? fromInstagram(output.data) : platform === "youtube" ? fromYouTube(output.data, handle) : fromX(output.data, handle);
  if (!profile) throw new Error(`Could not read the ${platform} page for ${handle}`);
  return { ok: true, profile };
}
