import {
  createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithCustomToken, signInWithEmailAndPassword,
  signInWithPopup, signOut as firebaseSignOut, updateProfile,
} from "firebase/auth";
import { api, ApiError, devLogin, signedIn } from "@/lib/api";
import { firebaseAuth, firebaseEnabled } from "@/lib/firebase";
import { setPlatform, type Platform } from "@/lib/platform";

export type Me = { uid: string; email: string | null; name: string | null; preferred?: Platform | null };

// The first answer after a quiet spell can be slow (the API sleeps), and reading Instagram and sorting the account take a while too.
export const SLOW = 60_000;

// Firebase's own messages are technical, and some would tell a stranger which emails have accounts.
const FRIENDLY: Record<string, string> = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use": "An account with this email already exists. Log in instead.",
  "auth/weak-password": "Use at least 8 characters.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/popup-closed-by-user": "The Google window was closed before signing in.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
  "auth/network-request-failed": "Can't reach the sign-in service. Check your connection.",
  "auth/user-disabled": "This account is turned off. Write to us.",
};

async function enter(work?: Promise<unknown>): Promise<Me> {
  try {
    await work;
    const me = await api<Me>("/creator/join", { method: "POST", timeout: SLOW });
    if (me.preferred) setPlatform(me.preferred);
    return me;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (e instanceof ApiError && e.status === 403) await signOut(); // A brand's or our team's login: it can't stay signed in here.
    throw new Error((code && FRIENDLY[code]) ?? (code?.startsWith("auth/") ? "Sign-in didn't work. Try again." : (e as Error).message));
  }
}

export const signOut = async () => (firebaseEnabled ? firebaseSignOut(firebaseAuth()) : devLogin(null));

/** Picks up a sign-in kept from an earlier visit. Null when there is none. */
export const restore = async () => ((await signedIn()) ? enter() : null);

const dev = (email: string) => enter(Promise.resolve(devLogin(email.split("@")[0].toLowerCase())));
export const withGoogle = () => enter(signInWithPopup(firebaseAuth(), new GoogleAuthProvider()));
export const logIn = (email: string, password: string) => (firebaseEnabled ? enter(signInWithEmailAndPassword(firebaseAuth(), email, password)) : dev(email));
export const signUp = (name: string, email: string, password: string) =>
  firebaseEnabled
    ? enter((async () => {
        const { user } = await createUserWithEmailAndPassword(firebaseAuth(), email, password);
        await updateProfile(user, { displayName: name });
        await user.getIdToken(true); // A fresh token carries the name to the API.
        void sendEmailVerification(user).catch(() => undefined);
      })())
    : dev(email);
// Always "sent": saying an address has no account would tell strangers who uses Creolytics.
export const resetPassword = (email: string) => sendPasswordResetEmail(firebaseAuth(), email).catch(() => undefined);

// Instagram and Google (for YouTube) ---------------------------------------------------------------------------------

type Site = "instagram" | "youtube";
const stateKey = (site: Site) => `${site}-state`;

/** Sends the browser to Instagram, or to Google for a YouTube channel. Both come back to /connect. */
function open(site: Site, url: string) {
  const state = crypto.randomUUID();
  sessionStorage.setItem(stateKey(site), state);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- Instagram's or Google's own page, not ours
  location.assign(`${url}&state=${state}`);
}
export const openInstagram = (url: string) => open("instagram", url);
export const openYouTube = (url: string) => open("youtube", url);

/** Which one this return is from, by the state we gave it. Null when neither: an old or a stranger's link. */
export function returning(params: URLSearchParams): Site | null {
  const state = params.get("state");
  return (["youtube", "instagram"] as const).find((site) => state && sessionStorage.getItem(stateKey(site)) === state) ?? null;
}

export type InstagramPick = { ticket: string; accounts: { id: string; handle: string; name: string; picture: string }[] };

/** Finishes on /connect. YouTube connects straight away; for Instagram it returns the accounts Facebook shared, to pick one. */
export async function finishConnect(params: URLSearchParams): Promise<{ site: Site; pick?: InstagramPick }> {
  // Without a state we made, someone else's link could connect their account to your login.
  const site = returning(params), code = params.get("code");
  if (params.get("error")) throw new Error("You didn't give permission, so nothing was connected.");
  if (!site || !code) throw new Error("This link has expired. Start again.");
  sessionStorage.removeItem(stateKey(site));
  setPlatform(site);
  if (site === "youtube") {
    if (!(await signedIn())) throw new Error("Log in first, then connect your channel.");
    await api(`/creator/youtube/connect?platform=youtube`, { method: "POST", json: { code }, timeout: SLOW });
    return { site };
  }
  return { site, pick: await api<InstagramPick>("/creator/instagram/accounts", { method: "POST", json: { code }, timeout: SLOW }) };
}

/** Connects the Instagram account picked to the login someone has, or signs them in with it. */
export async function chooseInstagram(ticket: string, id: string) {
  if (await signedIn()) await api("/creator/instagram/connect?platform=instagram", { method: "POST", json: { ticket, id }, timeout: SLOW });
  else {
    const { token } = await api<{ token: string }>("/creator/instagram/login", { method: "POST", json: { ticket, id }, timeout: SLOW });
    await enter(signInWithCustomToken(firebaseAuth(), token));
  }
}
