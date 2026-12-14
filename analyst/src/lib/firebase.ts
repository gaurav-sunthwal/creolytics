import { getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";

// Public by design: these identify the project. Access is controlled by the API checking each user's token.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** True when real sign-in is set up. Without it the app keeps the demo sign-in. */
export const firebaseEnabled = !!config.apiKey;

let auth: Auth | null = null;

/** Firebase Auth, started on first use in the browser. */
export function firebaseAuth(): Auth {
  if (!firebaseEnabled) throw new Error("Sign-in isn't set up.");
  return (auth ??= getAuth(getApps()[0] ?? initializeApp(config)));
}
