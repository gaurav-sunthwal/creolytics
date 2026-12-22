import { signOut } from "firebase/auth";
import { firebaseAuth, firebaseEnabled } from "@/lib/firebase";
import { currentPlatform } from "@/lib/platform";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

// Local work without Firebase: the sign-in page takes any name. Production builds compile this to false.
const DEV_AUTH = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEV_AUTH === "1";
const DEV_KEY = "creator-dev-login";
export const devLogin = (name: string | null) => (name ? sessionStorage.setItem(DEV_KEY, name) : sessionStorage.removeItem(DEV_KEY));

async function getToken(): Promise<string | undefined> {
  if (firebaseEnabled) {
    const auth = firebaseAuth();
    await auth.authStateReady(); // On a fresh page load the saved sign-in takes a moment to come back.
    return auth.currentUser?.getIdToken(); // Refreshed by Firebase before it expires.
  }
  const name = DEV_AUTH && sessionStorage.getItem(DEV_KEY);
  return name ? `dev:${name}` : undefined;
}
export const signedIn = async () => !!(await getToken());

type Options = { method?: "GET" | "POST" | "PUT" | "DELETE"; json?: unknown; timeout?: number };
export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** Calls the API. Throws an Error whose message is safe to show. */
export async function api<T>(path: string, { method = "GET", json, timeout = 20_000 }: Options = {}): Promise<T> {
  const publicUrl = path === "/creator/instagram/url" || path === "/creator/youtube/url";
  const token = publicUrl ? undefined : await getToken();
  // The creator's own calls are about the platform the portal shows, unless the path already names one.
  if (path.startsWith("/creator/") && !path.includes("platform=")) path += `${path.includes("?") ? "&" : "?"}platform=${currentPlatform()}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(json !== undefined && { "Content-Type": "application/json" }) },
      body: json === undefined ? undefined : JSON.stringify(json),
      cache: "no-store",
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  // The sign-in is over: the provider notices and shows the sign-in page. Someone may have signed in meanwhile; theirs stays.
  if (res.status === 401 && !publicUrl && firebaseEnabled && (await getToken().catch(() => undefined)) === token) await signOut(firebaseAuth());
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  // FastAPI puts our messages in `detail` as text; validation errors are a list, which isn't fit to show.
  if (!res.ok) throw new ApiError(res.status, typeof body?.detail === "string" ? body.detail : "Something in the form isn't right. Check it and try again.");
  return body as T;
}
