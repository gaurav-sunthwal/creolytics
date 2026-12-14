import { demoUsers } from "@/config/site";
import { seed } from "@/data/mock";
import { reduce, type Action } from "@/lib/store";
import type { Role, State } from "@/types";

// Stands in for the server: mock data in memory, saved to localStorage. Only the services and the session hooks read it.
const DATA_KEY = "creatorbase-demo-v5";
const ROLE_KEY = "creator-demo-role";

export type Snapshot = { data: State; role: Role | null };

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();

function loadData(): State {
  try {
    const saved = localStorage.getItem(DATA_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // Corrupt or blocked storage: fall through to fresh demo data.
  }
  return seed(Date.now());
}

function loadRole(): Role | null {
  try {
    const role = sessionStorage.getItem(ROLE_KEY);
    return role && role in demoUsers ? (role as Role) : null;
  } catch {
    return null;
  }
}

export function getSnapshot(): Snapshot {
  return (snapshot ??= { data: loadData(), role: loadRole() });
}

function set(next: Partial<Snapshot>) {
  snapshot = { ...getSnapshot(), ...next };
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  // Keeps two browser windows in step, so Client and Admin can be shown side by side.
  const onStorage = (e: StorageEvent) => {
    if (e.key === DATA_KEY || e.key === null) set({ data: loadData() });
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Applies an action and saves it. Returns false when the rules don't allow it. */
export function act(action: Action): boolean {
  const { data } = getSnapshot();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const next = reduce(data, action, id, Date.now());
  if (next === data) return false;
  // Saved only after the first action, so an untouched demo always opens with fresh dates.
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the demo still works until the tab is closed.
  }
  set({ data: next });
  return true;
}

// The role is per tab; the data is shared between tabs.
export function setRole(role: Role | null) {
  try {
    if (role) sessionStorage.setItem(ROLE_KEY, role);
    else sessionStorage.removeItem(ROLE_KEY);
  } catch {
    // Blocked storage: the role lasts until the page reloads.
  }
  set({ role });
}

export function reset() {
  try {
    localStorage.removeItem(DATA_KEY);
  } catch {
    // Nothing was saved, so there is nothing to clear.
  }
  set({ data: seed(Date.now()) });
}
