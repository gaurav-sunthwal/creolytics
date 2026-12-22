// The creator's side of a deal: who acts next, what is due when, and what has been recorded. Creator portal only.
import type { Brand, Campaign, DealRow, Deliverables } from "./deals.ts";
import type { Platform } from "./platform.ts";

export type Row = Omit<DealRow, "campaign"> & {
  brand: Brand; platform: Platform;
  campaign: DealRow["campaign"] & Pick<Campaign, "goLive" | "budgetMin" | "budgetMax">;
};

export type Next = { who: "you" | "brand" | "nobody"; text: string; action?: string };

/** Who moves the deal on, in plain words, and the button that does it when it's the creator. */
export function nextStep(d: Pick<Row, "status" | "turn" | "price" | "paidAt" | "unread">): Next {
  switch (d.status) {
    case "offered":
      return d.turn === "creator" ? { who: "you", text: "Answer the offer", action: "Review offer" } : { who: "brand", text: "The brand is deciding" };
    case "agreed": return { who: "you", text: "Post, then send the link", action: "Submit post link" };
    case "posted": return { who: "brand", text: "The brand is checking your post" };
    case "done":
      return d.price && !d.paidAt ? { who: "you", text: "Record the payment when it arrives", action: "Record payment" } : { who: "nobody", text: "Complete" };
    default: return { who: "nobody", text: d.status === "declined" ? "Declined" : "Cancelled" };
  }
}
export const waitsForMe = (d: Row) => nextStep(d).who === "you" || d.unread;

const DAY = 86_400_000;
/** Whole days since a moment, for "imported 9 days ago" warnings. */
export const daysSince = (t: number, now = Date.now()) => Math.floor((now - t) / DAY);
/** Midnight at the start of a YYYY-MM-DD day, local time. */
const startOf = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).getTime();
/** "Due today", "Due in 3 days", "2 days late". Null when there is no date. */
export function due(iso: string | null, now = Date.now()): { text: string; late: boolean; soon: boolean } | null {
  if (!iso) return null;
  const today = new Date(now);
  const days = Math.round((startOf(iso) - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / DAY);
  if (days < 0) return { text: `${-days} ${days === -1 ? "day" : "days"} late`, late: true, soon: true };
  if (days === 0) return { text: "Due today", late: false, soon: true };
  if (days === 1) return { text: "Due tomorrow", late: false, soon: true };
  return { text: `Due in ${days} days`, late: false, soon: days <= 7 };
}

const NAMES = { reel: "Reel", story: "Story", post: "Photo post" } as const;
/** One row per piece of work: 1 reel and 2 stories make "Reel", "Story 1", "Story 2". YouTube deals ask for videos. */
export function slots(d: Deliverables, platform: Platform): string[] {
  if (platform === "youtube") return ["Video"];
  return (["reel", "story", "post"] as const).flatMap((k) => {
    const n = d[k] ?? 0;
    return Array.from({ length: n }, (_, i) => (n > 1 ? `${NAMES[k]} ${i + 1}` : NAMES[k]));
  });
}

// The same patterns the API checks (backend/app/routers/deals.py POST). The server has the last word.
const LINKS: Record<Platform, [RegExp, string]> = {
  instagram: [/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv|stories)\/[\w./-]+(?:\?\S*)?$/i, "https://www.instagram.com/reel/…"],
  youtube: [/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|shorts\/|live\/)|youtu\.be\/)[\w-]{6,}\S*$/i, "https://www.youtube.com/watch?v=…"],
};
export const linkExample = (p: Platform) => LINKS[p][1];

/** What is wrong with each typed link, or null. Empty boxes are fine; the same link twice is not. */
export function checkLinks(urls: string[], platform: Platform): (string | null)[] {
  const seen = new Set<string>();
  return urls.map((raw) => {
    const url = raw.trim();
    if (!url) return null;
    if (!LINKS[platform][0].test(url)) return platform === "youtube" ? "Paste a YouTube video link, starting with https://www.youtube.com/ or https://youtu.be/" : "Paste an Instagram post link, starting with https://www.instagram.com/";
    // The post's own code, as the API reads it (backend/app/deals.py result), so tracking parameters don't hide a repeat.
    const key = (url.match(/\/(?:p|reel|reels|tv)\/([\w-]+)/) ?? url.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/)([\w-]{6,})/))?.[1] ?? url.replace(/[?#].*$/, "");
    if (seen.has(key)) return "This link is already in another row.";
    seen.add(key);
    return null;
  });
}

/** Money agreed in live and finished paid deals, and how much of it the creator has marked as received. */
export function payments(rows: Pick<Row, "status" | "price" | "paidAt">[]) {
  const counted = rows.filter((d) => d.price > 0 && ["agreed", "posted", "done"].includes(d.status));
  const agreed = counted.reduce((s, d) => s + d.price, 0);
  const received = counted.filter((d) => d.paidAt).reduce((s, d) => s + d.price, 0);
  return { agreed, received, open: agreed - received, deals: counted.length };
}
