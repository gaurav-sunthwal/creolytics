import type { Role } from "@/types";

/** Which portal this tab is signed in to. Who the person is comes from Firebase, and the API checks it on every request. */
export type Session = { role: Role | null };

const KEY = "creolytics-role";
let session: Session | null = null;
const listeners = new Set<() => void>();

function load(): Role | null {
  try {
    const role = sessionStorage.getItem(KEY);
    return role === "client" || role === "analyst" || role === "admin" ? role : null;
  } catch {
    return null; // Blocked storage: the sign-in is restored from Firebase instead.
  }
}

export const getSession = (): Session => (session ??= { role: load() });

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setRole(role: Role | null) {
  try {
    if (role) sessionStorage.setItem(KEY, role);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Blocked storage: the role lasts until the page reloads.
  }
  session = { role };
  listeners.forEach((l) => l());
}
