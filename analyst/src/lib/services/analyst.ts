import { DAY, findDuplicate, type CreatorPatch, type NewCreator } from "@/lib/store";
import type { Creator, Profile, State } from "@/types";
import { api, apiEnabled } from "@/lib/api";
import { ANALYST, isLive, perDay, read, write } from "./core";

const mine = (s: State) => s.creators.filter((c) => c.verifiedBy === ANALYST);
const isDue = (s: State, c: Creator) => isLive(c) && (!!c.report || Date.now() - c.lastVerifiedAt >= s.settings.reverifyDays * DAY);

/** Everything here is limited to the signed-in analyst's own entries. */
const mockAnalystService = {
  dashboard: () =>
    read((s) => {
      const own = mine(s);
      const today = new Date().setHours(0, 0, 0, 0);
      const decided = own.filter((c) => ["live", "inactive", "rejected"].includes(c.status));
      const approved = decided.filter((c) => c.status !== "rejected").length;
      return {
        today: own.filter((c) => c.addedAt >= today).length,
        week: own.filter((c) => c.addedAt >= today - 6 * DAY).length,
        target: s.analysts.find((a) => a.name === ANALYST)?.weeklyTarget ?? 10,
        approved,
        rejected: decided.length - approved,
        // Share of checked entries an admin accepted.
        score: decided.length ? Math.round((approved / decided.length) * 100) : null,
        perDay: perDay(own.map((c) => c.addedAt), 14),
        waiting: own.filter((c) => c.status === "pending" || c.status === "changes").sort((a, b) => b.addedAt - a.addedAt),
        due: own.filter((c) => isDue(s, c)).length,
      };
    }),
  entries: () => read((s) => mine(s).sort((a, b) => b.addedAt - a.addedAt)),
  entry: (id: string) =>
    read((s) => {
      const entry = mine(s).find((c) => c.id === id);
      if (!entry) throw new Error("This entry doesn't exist, or another analyst added it.");
      return entry;
    }),
  checkHandle: (handle: string) =>
    read((s) => {
      const twin = findDuplicate(s, handle);
      return twin ? { mine: twin.verifiedBy === ANALYST, status: twin.status } : null;
    }),
  /** Live Instagram data. Each successful call costs one context.dev credit. */
  fetchProfile: async (handle: string): Promise<Profile> => {
    const res = await fetch(`/api/instagram/${handle}`);
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) throw new Error(body?.error ?? "Couldn't reach Instagram. Try again.");
    return body;
  },
  add: (creator: Omit<NewCreator, "verifiedBy">) =>
    write({ type: "addCreator", creator: { ...creator, verifiedBy: ANALYST } }, "This creator is already in the database."),
  resubmit: (creatorId: string, patch: CreatorPatch) =>
    write({ type: "resubmitCreator", creatorId, patch, actor: ANALYST }, "This entry can't be changed right now."),
  queue: () =>
    read((s) =>
      mine(s)
        .filter((c) => isDue(s, c))
        .sort((a, b) => Number(!!b.report) - Number(!!a.report) || a.lastVerifiedAt - b.lastVerifiedAt),
    ),
  reverifyDays: () => read((s) => s.settings.reverifyDays),
  reverify: (creatorId: string, patch: CreatorPatch) => write({ type: "reverifyCreator", creatorId, patch, actor: ANALYST }),
};

type A = typeof mockAnalystService;
type R<K extends keyof A> = Awaited<ReturnType<A[K]>>;
const id = encodeURIComponent;

const apiAnalystService: A = {
  dashboard: () => api<R<"dashboard">>("/analyst/dashboard"),
  entries: () => api<R<"entries">>("/analyst/entries"),
  entry: (creatorId) => api<R<"entry">>(`/analyst/entries/${id(creatorId)}`),
  checkHandle: (handle) => api<R<"checkHandle">>("/analyst/check-handle", { query: { handle } }),
  fetchProfile: mockAnalystService.fetchProfile, // Already a server call: the Next route holds the context.dev key.
  add: (creator) => api<void>("/analyst/entries", { method: "POST", json: creator }),
  resubmit: (creatorId, patch) => api<void>(`/analyst/entries/${id(creatorId)}`, { method: "PUT", json: patch }),
  queue: () => api<R<"queue">>("/analyst/queue"),
  reverifyDays: () => api<number>("/analyst/reverify-days"),
  reverify: (creatorId, patch) => api<void>(`/analyst/entries/${id(creatorId)}/reverify`, { method: "POST", json: patch }),
};

/** Everything here is limited to the signed-in analyst's own entries. */
export const analystService = apiEnabled ? apiAnalystService : mockAnalystService;
