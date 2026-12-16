// The same file is in frontend/src/lib and creator/src/lib. Change both.
import { inr } from "./format.ts";

export type Side = "brand" | "creator";
export type Deliverables = { reel?: number; story?: number; post?: number };
export type Campaign = {
  id: string; title: string; brief: string; productUrl: string; deliverables: Deliverables; pay: "paid" | "barter" | "commission"; commission: number | null; budgetMin: number | null; budgetMax: number | null;
  categories: string[]; cities: string[]; languages: string[]; minFollowers: number | null; maxFollowers: number | null; applyBy: string; goLive: string | null;
  status: "open" | "private" | "closed" | "ended"; closedReason: string | null; createdAt: number;
};
export type Brand = { name: string; type: "Brand" | "Agency"; contact?: { name: string; email: string } | null };
export type Lead = Campaign & { brand: Brand };
export type DealAction = "accept" | "counter" | "decline" | "withdraw" | "cancel" | "posted" | "changes" | "approve" | "sales" | "paid" | "message" | "report";
export type Deal = {
  id: string; status: "offered" | "agreed" | "posted" | "done" | "declined" | "cancelled"; turn: Side; startedBy: Side; price: number; sales: number | null;
  createdAt: number; updatedAt: number; agreedAt: number | null; doneAt: number | null; paidAt: number | null; reported: boolean; can: DealAction[];
};
export type DealRow = Deal & { campaign: Pick<Campaign, "id" | "title" | "pay" | "commission" | "deliverables">; unread: boolean };
export type Message = { id: number; by: Side; event: string | null; text: string; at: number };
export type SentPost = { url: string; views: number | null; likes: number | null; comments: number | null };
/** What both sides accept. A draft while the deal is offered, then kept as it was. The handle is hidden until the brand has opened the creator. */
export type Agreement = { brand: string; creator: string; handle: string | null; title: string; brief: string; deliverables: Deliverables; pay: string; goLive: string | null; clauses: string[] };
export type DealFull = Deal & { campaign: Campaign; posts: SentPost[]; messages: Message[]; agreement: Agreement | null };

const WORDS = { reel: ["reel", "reels"], story: ["story", "stories"], post: ["photo post", "photo posts"] } as const;

/** "1 reel and 2 stories" */
export function toPost(d: Deliverables): string {
  const parts = (["reel", "story", "post"] as const).filter((k) => d[k]).map((k) => `${d[k]} ${WORDS[k][d[k] === 1 ? 0 : 1]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "";
}

export function budget(c: Pick<Campaign, "pay" | "commission" | "budgetMin" | "budgetMax">): string {
  if (c.pay === "commission") return `${c.commission}% of sales`;
  if (c.pay === "barter" || !c.budgetMax) return "Free product";
  if (c.budgetMin === c.budgetMax) return inr(c.budgetMax);
  return c.budgetMin ? `${inr(c.budgetMin)} to ${inr(c.budgetMax)}` : `Up to ${inr(c.budgetMax)}`;
}

export const price = (d: { price: number; campaign: Pick<Campaign, "pay" | "commission"> }) =>
  d.price ? inr(d.price) : d.campaign.pay === "commission" ? `${d.campaign.commission}% of sales` : "Free product";

/** Where a deal stands, in this side's words. "warn" means this side has to do something. */
export function standing(d: Pick<Deal, "status" | "turn" | "paidAt" | "price">, side: Side): { label: string; tone: "good" | "warn" | "accent" | "grey" } {
  const other = side === "brand" ? "creator" : "brand";
  switch (d.status) {
    case "offered": return d.turn === side ? { label: "Waiting for you", tone: "warn" } : { label: `Waiting for the ${other}`, tone: "grey" };
    case "agreed": return side === "creator" ? { label: "Post it", tone: "warn" } : { label: "Agreed", tone: "accent" };
    case "posted": return side === "brand" ? { label: "Check the post", tone: "warn" } : { label: "The brand is checking", tone: "accent" };
    case "done": return d.price && !d.paidAt ? { label: "Done, payment not confirmed", tone: side === "creator" ? "warn" : "accent" } : { label: "Done", tone: "good" };
    case "declined": return { label: "Declined", tone: "grey" };
    case "cancelled": return { label: "Cancelled", tone: "grey" };
  }
}

/** "₹25,000" typed by a person, as a number. */
export function readPrice(typed: string): number {
  const digits = typed.replace(/[₹,\s]/g, "");
  if (!/^\d+$/.test(digits) || +digits < 1 || +digits > 100_000_000) throw new Error("Type the full price in rupees, like 25000.");
  return +digits;
}

/** The owner's link with this creator's name on it, so Play Console or Google Analytics shows who sent each person. Null if it isn't a web link. */
export function trackedLink(link: string, handle: string, platform = "instagram"): string | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return null;
  }
  if (!url.hostname.includes(".")) return null;
  const tags = { utm_source: platform, utm_medium: "creator", utm_campaign: "creolytics", utm_content: handle.replace(/^@/, "") };
  // Google Play reads these from one "referrer" value. Everywhere else they are plain parameters.
  if (url.hostname === "play.google.com") url.searchParams.set("referrer", new URLSearchParams(tags).toString());
  else for (const [k, v] of Object.entries(tags)) url.searchParams.set(k, v);
  return url.toString();
}
