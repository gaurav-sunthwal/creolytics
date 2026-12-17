export type Revealed = { key: string; value?: string; manager?: string | null };

// The one contact value on screen, anywhere in the app. Showing another hides it. Kept in memory only.
let current: Revealed | null = null;
const listeners = new Set<() => void>();

function set(next: Revealed | null) {
  current = next;
  listeners.forEach((l) => l());
}

export const getRevealed = () => current;

export function subscribeRevealed(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Hides what was shown straight away, then shows this one once it arrives, unless another was asked for meanwhile. */
export async function reveal(key: string, load: () => Promise<{ value: string; manager: string | null }>) {
  set({ key });
  try {
    const found = await load();
    if (current?.key === key) set({ key, ...found });
  } catch (e) {
    hide(key);
    throw e;
  }
}

export function hide(key: string) {
  if (current?.key === key) set(null);
}
