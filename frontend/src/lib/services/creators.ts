import type { Kit } from "@/lib/media-kit";
import { parseQuery } from "@/lib/search";
import { api } from "@/lib/api";
import type { Benchmark, Client, ClientCreator, ContactField, CreatorPublicPage, Filters, SavedSearch, Sort, Unlock } from "@/types";

type Band = { p25: number; p50: number; p75: number; sample_size: number; category: string; size: string };
export type Detail = {
  mediaKit: Kit | null; creator: ClientCreator; page: CreatorPublicPage | null; reported: boolean; benchmark: Benchmark | null; similar: ClientCreator[];
  keyNumbers?: { rows: { key: string; label: string; value: number | null; benchmark: Band | null }[]; strengths: string[]; concerns: string[] } | null;
  signs?: { kind: string; text: string; url?: string }[];
  newScore?: { score: number | null; reason?: string; capped?: boolean; parts: { key: string; weight: number; points: number | null }[] } | null;
};
type Dashboard = { client: Client; planCredits: number; unlockedThisMonth: number; lists: number; pending: number; fresh: ClientCreator[]; rising: ClientCreator[]; categories: string[] };

/** Typed words become checklist filters. Use leftover words for public name and handle matching. */
function toQuery(f: Filters, sort: Sort, page: number, pageSize: number) {
  const parsed = Object.fromEntries(Object.entries(parseQuery(f.q)).filter(([k, v]) => k !== "q" && v));
  const filters = { ...f, ...parsed };
  return { ...filters, sort, page, pageSize };
}

const id = encodeURIComponent;

/** What a signed-in client can do with creators. */
export const creatorService = {
  search: (filters: Filters, sort: Sort, page: number, pageSize: number) => api<{ total: number; items: ClientCreator[]; similarNames?: boolean; widen?: { field: keyof Filters; total: number } | null }>("/creators", { query: toQuery(filters, sort, page, pageSize) }),
  suggest: (q: string) => api<{ id: string; name: string; handle: string; avatar: string | null; category: string; city: string }[]>("/creators/suggest", { query: { q } }),
  get: (creatorId: string) => api<Detail>(`/creators/${id(creatorId)}`),
  /** Someone on Instagram or YouTube itself, with the same details as our own creators. */
  live: (platform: string, handle: string) => api<Detail>(`/live/${platform}/${id(handle)}`),
  unlocked: () => api<(ClientCreator & { unlockedAt: number; via: Unlock["via"] })[]>("/creators/unlocked"),
  dashboard: () => api<Dashboard>("/creators/dashboard"),
  unlock: (creatorId: string) => api<{ name: string; credits: number }>(`/creators/${id(creatorId)}/unlock`, { method: "POST" }),
  /** One value per call, and the server records each one. */
  contact: (creatorId: string, field: ContactField) => api<{ value: string; manager: string | null }>(`/creators/${id(creatorId)}/contact`, { method: "POST", json: { field } }),
  report: (creatorId: string, reason: string) => api<void>(`/creators/${id(creatorId)}/report`, { method: "POST", json: { reason } }),
  savedSearches: () => api<SavedSearch[]>("/saved-searches"),
  saveSearch: (name: string, filters: Filters) => api<SavedSearch>("/saved-searches", { method: "POST", json: { name, filters } }).then(() => undefined),
  deleteSearch: (searchId: string) => api<void>(`/saved-searches/${id(searchId)}`, { method: "DELETE" }),
};
