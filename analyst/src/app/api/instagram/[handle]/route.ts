import { instagramProfile, scrape } from "@/lib/context-dev";
import { parseHandle, toProfile } from "@/lib/instagram";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Looks up a public profile through context.dev. Runs on the server so the key never reaches the browser. */
// shortcut: no sign-in check, because sign-in is simulated. Add one, with a limit per analyst, when there is real auth.
export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const handle = parseHandle(`@${(await params).handle}`);
  if (!handle) return fail("This isn't a valid Instagram handle.", 400);
  const key = process.env.CONTEXT_DEV_API_KEY;
  if (!key) return fail("Instagram lookups aren't set up. Add CONTEXT_DEV_API_KEY to .env.local.", 503);

  try {
    const res = await scrape(key, instagramProfile(handle));
    if (res.status === 429) return fail("Another lookup is still running. Try again in a few seconds.", 429);
    const body = await res.json();
    if (body.parsed?.error_code === "NOT_FOUND") return fail(`No Instagram account is called @${handle}.`, 404);
    if (!res.ok || !body.parsed?.success) throw new Error(`${res.status} ${body.error_code ?? body.parsed?.error_code}`);
    const profile = toProfile(body.parsed.data);
    return profile ? Response.json(profile) : fail("This account is private or hides its numbers, so it can't be added.", 422);
  } catch (error) {
    console.error("Instagram lookup failed:", error);
    return fail("Couldn't load this profile from Instagram. Try again.", 502);
  }
}
