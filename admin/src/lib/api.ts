import { signOut } from "firebase/auth";
import { getSnapshot, setRole } from "@/lib/db";
import { firebaseAuth, firebaseEnabled } from "@/lib/firebase";
import type { Client, Settings } from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");

/** True when a backend is configured. Without one the app keeps running on the in-browser demo data. */
export const apiEnabled = !!API_URL;

// Without Firebase settings (local demo only): signs in as the seeded dev user for the role picked on the demo
// sign-in page. Production builds compile this to false.
const DEV_AUTH = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEV_AUTH === "1";
async function getToken(): Promise<string | undefined> {
  if (firebaseEnabled) {
    const auth = firebaseAuth();
    await auth.authStateReady(); // On a fresh page load the saved sign-in takes a moment to come back.
    return auth.currentUser?.getIdToken(); // Refreshed by Firebase before it expires.
  }
  const role = DEV_AUTH ? getSnapshot().role : null;
  return role ? `dev:dev-${role}` : undefined;
}

/** The sign-in behind a refused request is over, so the app must ask for a new one instead of failing on every page. */
async function endSession(token: string | undefined) {
  // Someone may have signed in while the request was on its way. Their sign-in stays.
  if ((await getToken().catch(() => undefined)) !== token) return;
  setRole(null);
  await signOut(firebaseAuth());
}

type Options = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; json?: unknown; query?: Record<string, string | number | boolean | null | undefined>; timeout?: number };

/** Calls the API. Throws an Error whose message is safe to show in a toast. */
export async function api<T>(path: string, { method = "GET", json, query, timeout = 20_000 }: Options = {}): Promise<T> {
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
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  if (res.status === 401 && firebaseEnabled) await endSession(token);
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  // FastAPI puts our messages in `detail` as text; validation errors are a list, which isn't fit to show.
  if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "That didn't go through. Refresh and try again.");
  return body as T;
}

export type Me = { uid: string; email: string | null; name: string | null; phone: string | null; phoneVerified: boolean; role: string; client: Client | null };
export const getMe = () => api<Me>("/me");
export const getPlans = () => api<Settings["plans"]>("/plans");
