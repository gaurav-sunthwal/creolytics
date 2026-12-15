import { api, apiEnabled } from "@/lib/api";
import type { Correction, Dashboard, Entry, EntryDetail, EntryInput, Guide, Lead, LeadStage, Stats } from "@/types/portal";

const id = encodeURIComponent;

// shortcut: the analyst portal has no in-browser demo. Its rules (masking, duplicates, ownership) only mean anything on the server.
function needsApi<T>(call: () => Promise<T>): Promise<T> {
  return apiEnabled ? call() : Promise.reject(new Error("The analyst portal needs the API. Set NEXT_PUBLIC_API_URL in .env.local."));
}

/** Everything here is limited, on the server, to the signed-in analyst's own entries. */
export const analystService = {
  dashboard: () => needsApi(() => api<Dashboard>("/analyst/dashboard")),
  entries: (status?: string) => needsApi(() => api<Entry[]>("/analyst/entries", { query: { status } })),
  entry: (entryId: string) => needsApi(() => api<EntryDetail>(`/analyst/entries/${id(entryId)}`)),
  create: (input: EntryInput) => needsApi(() => api<{ id: string }>("/analyst/entries", { method: "POST", json: input })),
  update: (entryId: string, input: EntryInput) => needsApi(() => api<void>(`/analyst/entries/${id(entryId)}`, { method: "PUT", json: input })),
  submit: (entryId: string) => needsApi(() => api<void>(`/analyst/entries/${id(entryId)}/submit`, { method: "POST" })),
  /** Yes/no only. The server never says anything about the record it matched. */
  check: (q: { handle?: string; email?: string; phone?: string; exclude?: string }) =>
    needsApi(() => api<{ duplicate: boolean; message: string }>("/analyst/check", { method: "POST", json: q })),
  stats: (url: string) => needsApi(() => api<Stats>("/analyst/stats", { query: { url } })),
  propose: (entryId: string, c: { field: string; value: unknown; reason: string; source?: string }) =>
    needsApi(() => api<void>(`/analyst/entries/${id(entryId)}/corrections`, { method: "POST", json: c })),
  corrections: () => needsApi(() => api<Correction[]>("/analyst/corrections")),
  leads: () => needsApi(() => api<Lead[]>("/analyst/leads")),
  claim: (handle: string, note = "") => needsApi(() => api<Lead>("/analyst/leads", { method: "POST", json: { handle, note } })),
  updateLead: (leadId: string, patch: { stage?: LeadStage; note?: string }) => needsApi(() => api<Lead>(`/analyst/leads/${id(leadId)}`, { method: "PATCH", json: patch })),
  guide: () => needsApi(() => api<Guide>("/analyst/guide")),
};
