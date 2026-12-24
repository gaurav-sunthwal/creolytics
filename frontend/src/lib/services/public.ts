import {
  createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signOut, updateProfile,
} from "firebase/auth";
import { appRole } from "@/config/site";
import { api, getMe } from "@/lib/api";
import { setRole } from "@/lib/session";
import { firebaseAuth } from "@/lib/firebase";
import type { Role } from "@/types";

type ReelRate = { source: "creators" | "market"; count: number; reel: [number, number]; story: [number, number] };
export const toolService = {
  reelRate: (category: string, followers: number) => api<ReelRate>("/public/reel-rate", { query: { category, followers } }),
};

type Lead = { kind: "contact" | "demo"; name: string; email: string; company?: string; message: string; date?: string; time?: string };
/** Admins read these under Messages. */
export const leadService = { submit: (lead: Lead) => api<void>("/public/messages", { method: "POST", json: lead }) };

const WRONG_PORTAL: Record<Role, string> = {
  client: "This account belongs to our team. Use the staff portal to sign in.",
  analyst: "This account isn't an analyst account.",
  admin: "This account isn't an admin account.",
};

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
  "auth/user-disabled": "This account is turned off. Contact support.",
};

async function friendly<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    const code = (e as { code?: string }).code;
    throw new Error((code && FRIENDLY[code]) ?? (code?.startsWith("auth/") ? "Sign-in didn't work. Try again." : (e as Error).message));
  }
}

/** The API decides who someone is. An account for another portal is signed straight back out. */
async function enterPortal() {
  const me = await getMe();
  if (me.role !== appRole) {
    await signOut(firebaseAuth());
    throw new Error(WRONG_PORTAL[appRole]);
  }
  setRole(appRole);
  return me;
}

/** Sign-in through Firebase. */
export const firebaseAuthService = {
  google: () => friendly(signInWithPopup(firebaseAuth(), new GoogleAuthProvider()).then(enterPortal)),
  email: (email: string, password: string) => friendly(signInWithEmailAndPassword(firebaseAuth(), email, password).then(enterPortal)),
  signUp: (f: { name: string; phone: string; email: string; password: string }) =>
    friendly((async () => {
      const { user } = await createUserWithEmailAndPassword(firebaseAuth(), f.email, f.password);
      await updateProfile(user, { displayName: f.name });
      await user.getIdToken(true); // A fresh token carries the name to the API.
      void sendEmailVerification(user).catch(() => undefined); // Signing up works without it; invites need it.
      const me = await enterPortal();
      // If this fails the account still exists, so the next page asks for the number instead.
      await api<void>("/account", { method: "PATCH", json: { phone: f.phone } }).catch(() => undefined);
      return me;
    })()),
  // Always "sent": saying an address has no account would tell strangers who our customers are.
  resetPassword: (email: string) => sendPasswordResetEmail(firebaseAuth(), email).catch(() => undefined),
  /** Picks up a sign-in kept from an earlier visit, for example in a new tab. */
  restore: async () => {
    const auth = firebaseAuth();
    await auth.authStateReady();
    return auth.currentUser ? enterPortal() : null;
  },
  signOut: async () => {
    setRole(null); // First, so the signed-in screens close before the token goes and nothing asks the API without one.
    await signOut(firebaseAuth());
  },
};
