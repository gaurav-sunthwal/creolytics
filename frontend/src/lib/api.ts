import { signOut } from "firebase/auth";
import { setRole } from "@/lib/session";
import { firebaseAuth } from "@/lib/firebase";
import type { Lookup } from "@/lib/context-dev";
import type { Account, Platform } from "@/lib/social";
import type { Client, Settings } from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

async function getToken(): Promise<string | undefined> {
  const auth = firebaseAuth();
  await auth.authStateReady(); // On a fresh page load the saved sign-in takes a moment to come back.
  return auth.currentUser?.getIdToken(); // Refreshed by Firebase before it expires.
}

/** Creators on a site itself, in our database or not. Our own server asks, because the search is paid for with a private key. */
export const findOnSite = (platform: Platform, q: string) => ownServer<Account[]>({ platform, q }, "The search is busy. Wait a minute, then try again.");

/** One public profile, for the people our API can't read: LinkedIn members and personal Instagram accounts. */
export const readOnSite = (platform: Platform, handle: string) => ownServer<Lookup & { readAt?: string }>({ platform, handle }, "The site didn't let us read this profile just now.");

async function ownServer<T>(query: Record<string, string>, failed: string): Promise<T> {
  const res = await fetch(`/api/accounts?${new URLSearchParams(query)}`, { headers: { Authorization: `Bearer ${await getToken()}` }, signal: AbortSignal.timeout(70_000) }).catch(() => null);
  if (!res?.ok) throw new Error(failed);
  return res.json();
}

/** The sign-in behind a refused request is over, so the app must ask for a new one instead of failing on every page. */
async function endSession(token: string | undefined) {
  // Someone may have signed in while the request was on its way. Their sign-in stays.
  if ((await getToken().catch(() => undefined)) !== token) return;
  setRole(null);
  await signOut(firebaseAuth());
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; json?: unknown; query?: Record<string, string | number | boolean | null | undefined> };

/** Calls the API. Throws an Error whose message is safe to show in a toast. */
export async function api<T>(path: string, { method = "GET", json, query }: Options = {}): Promise<T> {
  if (!API_URL) throw new Error("NEXT_PUBLIC_API_URL isn't set.");
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== "" && v !== false) params.set(k, String(v));
  const token = await getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}${params.size ? `?${params}` : ""}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(json !== undefined && { "Content-Type": "application/json" }) },
      body: json === undefined ? undefined : JSON.stringify(json),
      cache: "no-store",
      // The free Render instance can take a while to wake; past this, the person should see an error, not a spinner.
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  if (res.status === 401) await endSession(token);
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  // FastAPI puts our messages in `detail` as text; validation errors are a list, which isn't fit to show.
  if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "That didn't go through. Refresh and try again.");
  return body as T;
}

export type Me = { uid: string; email: string | null; name: string | null; phone: string | null; phoneVerified: boolean; role: string; client: Client | null };
export const getMe = () => api<Me>("/me");
export const getPlans = () => api<Settings["plans"]>("/plans");
