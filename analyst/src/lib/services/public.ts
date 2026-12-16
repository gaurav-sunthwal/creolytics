import {
  createUserWithEmailAndPassword, getMultiFactorResolver, GoogleAuthProvider, multiFactor, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, TotpMultiFactorGenerator, updateProfile, type MultiFactorError, type MultiFactorResolver,
  type TotpSecret,
} from "firebase/auth";
import { appRole } from "@/config/site";
import { api, getMe } from "@/lib/api";
import { setRole } from "@/lib/db";
import { firebaseAuth } from "@/lib/firebase";
import { mockProfile } from "@/lib/instagram";
import type { Role } from "@/types";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Free tools, forms and sign-in: everything that works without an account. */
export const toolService = {
  profile: async (handle: string) => {
    await wait(1100);
    return mockProfile(handle);
  },
};

export const leadService = {
  /** TODO connect to a CRM or inbox. Nothing is sent in this build. */
  submit: async (_kind: "contact" | "demo", _fields: Record<string, string>) => wait(500),
};

export const authService = {
  signIn: async (role: Role) => {
    await wait(300);
    setRole(role);
  },
  /** TODO create a real workspace. The demo opens the sample client instead. */
  signUp: async (_fields: Record<string, string>) => {
    await wait(500);
    setRole("client");
  },
  resetPassword: async (_email: string) => wait(500),
  signOut: () => setRole(null),
};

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

/** Analysts and admins must sign in with an authenticator app. These steps come back from sign-in instead of an account. */
export type SecondStep =
  | { step: "code"; resolver: MultiFactorResolver }
  | { step: "enroll"; secret: TotpSecret; qrUrl: string };

const STAFF = appRole === "analyst" || appRole === "admin";
// Local testing only: "0" skips setting up an authenticator, matching REQUIRE_2FA=0 on the API. The API still decides.
const REQUIRE_2FA = process.env.NEXT_PUBLIC_REQUIRE_2FA !== "0";

/** Signs in with email and password, or says which 2FA step comes next. */
async function staffSignIn(email: string, password: string): Promise<SecondStep | Awaited<ReturnType<typeof enterPortal>>> {
  const auth = firebaseAuth();
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/multi-factor-auth-required") throw e;
    return { step: "code", resolver: getMultiFactorResolver(auth, e as MultiFactorError) };
  }
  if (!REQUIRE_2FA) return enterPortal();
  // Signed in with a password only: the account has no authenticator yet, so set one up now.
  const user = auth.currentUser!;
  const secret = await TotpMultiFactorGenerator.generateSecret(await multiFactor(user).getSession());
  return { step: "enroll", secret, qrUrl: secret.generateQrCodeUrl(user.email ?? "account", "Creolytics") };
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

/** Real sign-in through Firebase. Used when the Firebase settings are present. */
export const firebaseAuthService = {
  google: () => friendly(signInWithPopup(firebaseAuth(), new GoogleAuthProvider()).then(enterPortal)),
  email: (email: string, password: string) =>
    friendly(STAFF ? staffSignIn(email, password) : signInWithEmailAndPassword(firebaseAuth(), email, password).then(enterPortal)),
  /** The 6-digit code from the authenticator app, for an account that already has one. */
  verifyCode: (resolver: MultiFactorResolver, code: string) =>
    friendly((async () => {
      const hint = resolver.hints.find((h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID);
      if (!hint) throw new Error("This account has no authenticator app. Ask an admin to reset your 2FA.");
      await resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code));
      return enterPortal();
    })()),
  /** Finishes setting up the authenticator, then signs out: the next sign-in asks for a code, which is what the API checks for. */
  enroll: (secret: TotpSecret, code: string) =>
    friendly((async () => {
      const auth = firebaseAuth();
      await multiFactor(auth.currentUser!).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret, code), "Authenticator app");
      await signOut(auth);
    })()),
  signUp: (f: { type: "Brand" | "Agency"; company: string; name: string; email: string; password: string }) =>
    friendly((async () => {
      const { user } = await createUserWithEmailAndPassword(firebaseAuth(), f.email, f.password);
      await updateProfile(user, { displayName: f.name });
      await user.getIdToken(true); // A fresh token carries the name to the API.
      void sendEmailVerification(user).catch(() => undefined); // Signing up works without it; invites need it.
      const me = await enterPortal();
      await api<void>("/account", { method: "PATCH", json: { company: f.company, type: f.type } });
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
