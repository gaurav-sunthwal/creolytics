import { api } from "@/lib/api";
import type { Board, Dashboard, Entry, EntryDetail, EntryInput, Guide, Lead, LeadStage, RequestedCreator, Submitted } from "@/types/portal";

const id = encodeURIComponent;


/** Everything here is limited, on the server, to the signed-in analyst's own creators. */
export const analystService = {
  dashboard: () => api<Dashboard>("/analyst/dashboard"),
  board: (platform: string) => api<Board>("/analyst/board", { query: { platform } }),
  // The server asks the platform and then the AI before it answers, so this can take longer than other calls.
  addLink: (platform: string, url: string) => api<Submitted>("/analyst/links", { method: "POST", json: { platform, url }, timeout: 75_000 }),
  entries: (status?: string) => api<Entry[]>("/analyst/entries", { query: { status } }),
  entry: (entryId: string) => api<EntryDetail>(`/analyst/entries/${id(entryId)}`),
  update: (entryId: string, input: EntryInput) => api<void>(`/analyst/entries/${id(entryId)}`, { method: "PUT", json: input }),
  resubmit: (entryId: string) => api<void>(`/analyst/entries/${id(entryId)}/submit`, { method: "POST" }),
  link: (entryId: string) => api<{ url: string; expiresAt: number }>(`/analyst/entries/${id(entryId)}/link`, { method: "POST" }),
  leads: () => api<Lead[]>("/analyst/leads"),
  requested: () => api<RequestedCreator[]>("/analyst/requested"),
  claim: (handle: string, note = "") => api<Lead>("/analyst/leads", { method: "POST", json: { handle, note } }),
  updateLead: (leadId: string, patch: { stage?: LeadStage; note?: string }) => api<Lead>(`/analyst/leads/${id(leadId)}`, { method: "PATCH", json: patch }),
  guide: () => api<Guide>("/analyst/guide"),
};
