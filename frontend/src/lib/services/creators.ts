import { DAY, isUnlocked, unlockBlocker } from "@/lib/store";
import { benchmark } from "@/lib/rates";
import { parseQuery, searchCreators } from "@/lib/search";
import { api, apiEnabled } from "@/lib/api";
import type { CreatorPublicPage, Filters, SavedSearch, Sort } from "@/types";
import { CLIENT, creatorsByIds, forClient, isLive, read, write } from "./core";

/** What a signed-in client can do with creators, on the in-browser demo data. */
const mockCreatorService = {
  search: (filters: Filters, sort: Sort, page: number, pageSize: number) =>
    read((s) => {
      const all = searchCreators(s.creators.filter(isLive).map((c) => forClient(s, c)), filters, sort, Date.now());
      return { total: all.length, items: all.slice((page - 1) * pageSize, page * pageSize) };
    }),

  get: (id: string) =>
    read((s) => {
      const creator = s.creators.find((c) => c.id === id);
      // An unlocked creator stays visible to clients who paid for it, even after it is deactivated.
      if (!creator || (!isLive(creator) && !isUnlocked(s, CLIENT, id))) throw new Error("This creator is no longer listed.");
      const similar = s.creators
        .filter((c) => isLive(c) && c.id !== id && c.category === creator.category)
        .sort((a, b) => Math.abs(Math.log(a.followers / creator.followers)) - Math.abs(Math.log(b.followers / creator.followers)))
        .slice(0, 3);
      return {
        creator: forClient(s, creator),
        page: null as CreatorPublicPage | null,
        reported: !!creator.report,
        benchmark: benchmark(s.creators, creator),
        similar: similar.map((c) => forClient(s, c)),
      };
    }),

  unlocked: () =>
    read((s) =>
      s.unlocks
        .filter((u) => u.clientId === CLIENT)
        .sort((a, b) => b.at - a.at)
        .flatMap((u) => creatorsByIds(s, [u.creatorId]).map((c) => ({ ...forClient(s, c), unlockedAt: u.at, via: u.via }))),
    ),

  dashboard: () =>
    read((s) => {
      const client = s.clients.find((c) => c.id === CLIENT)!;
      const now = Date.now();
      const live = s.creators.filter(isLive);
      const mine = s.unlocks.filter((u) => u.clientId === CLIENT);
      // "Your categories" are the ones this client unlocks most.
      const tally = new Map<string, number>();
      for (const c of creatorsByIds(s, mine.map((u) => u.creatorId))) tally.set(c.category, (tally.get(c.category) ?? 0) + 1);
      const categories = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
      const rising = live.filter((c) => c.isRising);
      const inMine = rising.filter((c) => categories.includes(c.category));
      return {
        client,
        planCredits: s.settings.plans.find((p) => p.name === client.plan)!.credits,
        unlockedThisMonth: mine.filter((u) => now - u.at < 30 * DAY).length,
        lists: s.lists.filter((l) => l.clientId === CLIENT).length,
        pending: s.requests.filter((r) => r.clientId === CLIENT && r.status === "pending").length,
        fresh: live.filter((c) => now - c.addedAt < 7 * DAY).sort((a, b) => b.addedAt - a.addedAt).map((c) => forClient(s, c)),
        rising: [...inMine, ...rising.filter((c) => !inMine.includes(c))].slice(0, 5).map((c) => forClient(s, c)),
        categories,
      };
    }),

  unlock: (creatorId: string) =>
    write({ type: "unlock", clientId: CLIENT, creatorId }, (s) => unlockBlocker(s, CLIENT, Date.now()) ?? "This creator is already unlocked or no longer listed.")
      .then(() => read((s) => ({ name: s.creators.find((c) => c.id === creatorId)!.name, credits: s.clients.find((c) => c.id === CLIENT)!.credits }))),
  report: (creatorId: string, reason: string) =>
    write({ type: "reportCreator", clientId: CLIENT, creatorId, reason }, "This creator is already being checked again."),

  savedSearches: () => read((s) => s.searches.filter((x) => x.clientId === CLIENT)),
  saveSearch: (name: string, filters: Filters) => write({ type: "saveSearch", clientId: CLIENT, name, filters }),
  deleteSearch: (searchId: string) => write({ type: "deleteSearch", searchId }),
};

type Mock = typeof mockCreatorService;
type Result<K extends keyof Mock> = Awaited<ReturnType<Mock[K]>>;

/** Typed words become checklist filters, the same way the demo reads them. Leftover words are dropped: the API has no free-text search. */
function toQuery(f: Filters, sort: Sort, page: number, pageSize: number) {
  const parsed = Object.fromEntries(Object.entries(parseQuery(f.q)).filter(([k, v]) => k !== "q" && v));
  const { q: _q, ...filters } = { ...f, ...parsed };
  return { ...filters, sort, page, pageSize };
}

/** The same calls against the API. Typed against the demo version, so pages can't tell them apart. */
const apiCreatorService: Mock = {
  search: (filters, sort, page, pageSize) => api<Result<"search">>("/creators", { query: toQuery(filters, sort, page, pageSize) }),
  get: (id) => api<Result<"get">>(`/creators/${encodeURIComponent(id)}`),
  unlocked: () => api<Result<"unlocked">>("/creators/unlocked"),
  dashboard: () => api<Result<"dashboard">>("/creators/dashboard"),
  unlock: (creatorId) => api<{ name: string; credits: number }>(`/creators/${encodeURIComponent(creatorId)}/unlock`, { method: "POST" }),
  report: (creatorId, reason) => api<void>(`/creators/${encodeURIComponent(creatorId)}/report`, { method: "POST", json: { reason } }),
  savedSearches: () => api<SavedSearch[]>("/saved-searches"),
  saveSearch: (name, filters) => api<SavedSearch>("/saved-searches", { method: "POST", json: { name, filters } }).then(() => undefined),
  deleteSearch: (searchId) => api<void>(`/saved-searches/${encodeURIComponent(searchId)}`, { method: "DELETE" }),
};

export const creatorService = apiEnabled ? apiCreatorService : mockCreatorService;
