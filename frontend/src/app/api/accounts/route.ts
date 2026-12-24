import { findAccounts, lookupProfile } from "@/lib/context-dev";
import { cleanHandle, isPlatform } from "@/lib/social";

/** Creators on Instagram, YouTube or LinkedIn itself: a search with `q`, or one profile with `handle`. New ones cost credits, so only a signed-in client may ask. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const platform = params.get("platform") ?? "", q = params.get("q")?.trim() ?? "";
  const handle = isPlatform(platform) && cleanHandle(platform, params.get("handle") ?? "");
  if (!isPlatform(platform) || platform === "x" || (!handle && !q) || q.length > 300) return Response.json({ error: "Bad search" }, { status: 400 });

  const me = await fetch(`${process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "")}/me`, {
    headers: { Authorization: request.headers.get("authorization") ?? "" }, cache: "no-store", signal: AbortSignal.timeout(8000),
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (me?.role !== "client") return Response.json({ error: "Sign in first" }, { status: 401 });

  try {
    return Response.json(await (handle ? lookupProfile(platform, handle) : findAccounts(platform, q)));
  } catch (error) {
    console.error("Account search failed:", error);
    return Response.json({ error: "Search failed" }, { status: 503 });
  }
}
