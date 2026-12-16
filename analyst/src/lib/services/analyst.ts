import { api, apiEnabled } from "@/lib/api";
import type { Board, Dashboard, Entry, EntryDetail, EntryInput, Guide, Lead, LeadStage, RequestedCreator, Submitted } from "@/types/portal";

const id = encodeURIComponent;

// shortcut: the analyst portal has no in-browser demo. Its rules (masking, duplicates, quotas) only mean anything on the server.
function needsApi<T>(call: () => Promise<T>): Promise<T> {
  return apiEnabled ? call() : Promise.reject(new Error("The analyst portal needs the API. Set NEXT_PUBLIC_API_URL in .env.local."));
}

/** Everything here is limited, on the server, to the signed-in analyst's own creators. */
export const analystService = {
  dashboard: () => needsApi(() => api<Dashboard>("/analyst/dashboard")),
  board: (platform: string) => needsApi(() => api<Board>("/analyst/board", { query: { platform } })),
  // The server asks the platform and then the AI before it answers, so this can take longer than other calls.
  addLink: (platform: string, url: string) => needsApi(() => api<Submitted>("/analyst/links", { method: "POST", json: { platform, url }, timeout: 75_000 })),
  entries: (status?: string) => needsApi(() => api<Entry[]>("/analyst/entries", { query: { status } })),
  entry: (entryId: string) => needsApi(() => api<EntryDetail>(`/analyst/entries/${id(entryId)}`)),
  update: (entryId: string, input: EntryInput) => needsApi(() => api<void>(`/analyst/entries/${id(entryId)}`, { method: "PUT", json: input })),
  resubmit: (entryId: string) => needsApi(() => api<void>(`/analyst/entries/${id(entryId)}/submit`, { method: "POST" })),
  link: (entryId: string) => needsApi(() => api<{ url: string; expiresAt: number }>(`/analyst/entries/${id(entryId)}/link`, { method: "POST" })),
  leads: () => needsApi(() => api<Lead[]>("/analyst/leads")),
  requested: () => needsApi(() => api<RequestedCreator[]>("/analyst/requested")),
  claim: (handle: string, note = "") => needsApi(() => api<Lead>("/analyst/leads", { method: "POST", json: { handle, note } })),
  updateLead: (leadId: string, patch: { stage?: LeadStage; note?: string }) => needsApi(() => api<Lead>(`/analyst/leads/${id(leadId)}`, { method: "PATCH", json: patch })),
  guide: () => needsApi(() => api<Guide>("/analyst/guide")),
};
