import type { Campaign, Deal, Message, Side } from "./deals.ts";

export type Conversation = Pick<Deal, "id" | "price" | "turn" | "status"> & {
  creator: { id: string; name: string; handle: string; avatar: string | null };
  campaign: Pick<Campaign, "id" | "title" | "pay" | "commission">;
  unlocked: boolean; canMessage: boolean; acceptedBy: Side | null; acceptedAt: number | null;
};
export type Preview = Conversation & {
  unread: boolean; at: number; preview: string; by: Side; lastId: number; hasEmail: boolean;
};
export type Thread = Conversation & { messages: Message[]; next: number | null };
export const views = [
  ["all", "All chats"], ["unread", "Unread"], ["review", "Needs review"],
  ["waiting", "Awaiting creator"], ["accepted", "Accepted"], ["closed", "Closed"],
] as const;
export type View = typeof views[number][0];

export function stage(d: Pick<Conversation, "status" | "turn">) {
  switch (d.status) {
    case "offered": return d.turn === "brand" ? "Your turn" : "Awaiting creator";
    case "agreed": return "Accepted";
    case "posted": return "Review post";
    case "done": return "Completed";
    case "declined": return "Declined";
    case "cancelled": return "Cancelled";
  }
}

export function draftLink(address: string, subject: string, body: string) {
  if (!/^[^\s@,;?&#]+@[^\s@,;?&#]+$/.test(address)) throw new Error("This email address is unavailable.");
  return `mailto:${encodeURIComponent(address).replace("%40", "@")}?subject=${encodeURIComponent(subject.replace(/[\r\n]/g, " "))}&body=${encodeURIComponent(body)}`;
}
