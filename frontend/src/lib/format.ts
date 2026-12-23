const rupee = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const whole = new Intl.NumberFormat("en-IN");
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const MISSING = "N/A";

/** Short Indian counts: 950, 12.4K, 1.2L, 1.5Cr. */
export function num(n: number | null) {
  if (n === null) return MISSING;
  const cut = (x: number) => String(x >= 100 ? Math.round(x) : +x.toFixed(1));
  if (n >= 1e7) return `${cut(n / 1e7)}Cr`;
  if (n >= 99_950) return `${cut(n / 1e5)}L`;
  if (n >= 1e3) return `${cut(n / 1e3)}K`;
  return String(n);
}
export const full = (n: number) => whole.format(n);
export const inr = (n: number) => rupee.format(n);
/** True when a rate is our estimate. A YouTube creator's main rate is for a video, not a reel. */
export const isEstimate = (c: { estimated?: string[]; platform?: string }, kind: "reel" | "story" = "reel") =>
  !!c.estimated?.includes(kind === "reel" && c.platform === "youtube" ? "rate.youtube" : `rate.${kind}`);
/** A creator's rate for brands. "Est." marks one worked out from typical market rates, not given by the creator. 0 means we have none. */
export const rate = (c: { ratePerReel: number | null; ratePerStory: number | null; unlocked?: boolean; estimated?: string[]; platform?: string }, kind: "reel" | "story" = "reel") => {
  if (c.unlocked === false) return "Locked";
  const n = kind === "reel" ? c.ratePerReel : c.ratePerStory;
  return n != null && n > 0 ? `${isEstimate(c, kind) ? "Est. " : ""}${inr(n)}` : "Not shared";
};
/** Short rupee amounts for chart axes: ₹50K, ₹1.7L. */
export const inrShort = (n: number) => `₹${num(n)}`;
/** Small rates get a second digit, so 0.04% doesn't read as zero. */
export const pct = (n: number | null) => (n === null ? MISSING : `${n.toFixed(n && Math.abs(n) < 1 ? 2 : 1)}%`);
export const day = (t: number | string) => date.format(new Date(t));
export const when = (t: number) => dateTime.format(t);
export const count = (n: number, word: string, many = `${word}s`) => `${full(n)} ${n === 1 ? word : many}`;

export function ago(t: number) {
  const min = Math.max(0, Math.round((Date.now() - t) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`;
  const days = Math.round(min / 1440);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

/** What a client may see before unlocking. */
export const maskName = (name: string) => {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : `${first.slice(0, 3)}•••`; // A one-word name is often the handle itself.
};
export const maskHandle = (handle: string) => `@${handle.slice(0, 2)}••••••`;


/** Median views of recent videos, the same number the profile shows. Records typed in by an analyst only have an average, so it says so. */
export const typicalViews = (c: { medianViews?: number | null; avgReelViews: number | null }) =>
  c.medianViews != null ? num(c.medianViews) : c.avgReelViews != null ? `${num(c.avgReelViews)} avg` : "—";
