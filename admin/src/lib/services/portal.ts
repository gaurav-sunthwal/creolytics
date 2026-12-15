import { api, apiEnabled } from "@/lib/api";
import type { Decision } from "@/types";
import type { ContactSource, ContactType, Entry } from "@/types/portal";

const id = encodeURIComponent;
// shortcut: no in-browser demo for the analyst-portal review screens; masking and reveal logging only exist on the server.
function needsApi<T>(call: () => Promise<T>): Promise<T> {
  return apiEnabled ? call() : Promise.reject(new Error("Analyst review needs the API. Set NEXT_PUBLIC_API_URL in .env.local."));
}

export type QueuedEntry = Entry & { duplicateWarning: boolean; dmProof: string };
export type PendingCorrection = { id: string; creatorId: string; handle: string; field: string; reason: string; analyst: string; at: number; value: unknown; current: unknown };
export type AnalystRow = {
  id: string; name: string; email: string; status: "active" | "invited" | "suspended"; inviteExpired: boolean; targetDaily: number; targetMonthly: number;
  niches: string[]; cities: string[]; entries: number; week: number; pending: number; approvalRate: number | null;
};
export type Performance = { analystId: string; name: string; submitted: number; approved: number; rejected: number; sentBack: number; approvalRate: number | null; avgReviewMinutes: number | null; topReasons: [string, number][] };
export const REJECT_REASONS = ["Duplicate", "Fake or low-quality account", "No consent", "Wrong or unverifiable contact", "Outside our niches", "Other"] as const;

export const portalService = {
  queue: () => needsApi(() => api<QueuedEntry[]>("/admin/entries")),
  open: (creatorId: string) => needsApi(() => api<void>(`/admin/entries/${id(creatorId)}/open`, { method: "POST" })),
  /** Every call is written to the audit log on the server. */
  reveal: (creatorId: string) => needsApi(() => api<{ contacts: Partial<Record<ContactType, string>>; sources: Partial<Record<ContactType, ContactSource>> }>(`/admin/creators/${id(creatorId)}/contacts/reveal`, { method: "POST" })),
  review: (creatorId: string, decision: Decision, comment: string, reason?: string, fieldComments?: Record<string, string>) =>
    needsApi(() => api<void>(`/admin/entries/${id(creatorId)}/review`, { method: "POST", json: { decision, comment, reason, fieldComments } })),
  corrections: () => needsApi(() => api<PendingCorrection[]>("/admin/corrections")),
  reviewCorrection: (correctionId: string, approve: boolean, comment: string) => needsApi(() => api<void>(`/admin/corrections/${id(correctionId)}/review`, { method: "POST", json: { approve, comment } })),
  analysts: () => needsApi(() => api<AnalystRow[]>("/admin/analysts")),
  updateAnalyst: (analystId: string, patch: Partial<Pick<AnalystRow, "targetDaily" | "targetMonthly" | "niches" | "cities">>) => needsApi(() => api<void>(`/admin/analysts/${id(analystId)}`, { method: "PATCH", json: patch })),
  suspend: (analystId: string, suspended: boolean) => needsApi(() => api<void>(`/admin/analysts/${id(analystId)}/suspend`, { method: "POST", json: { suspended } })),
  performance: () => needsApi(() => api<Performance[]>("/admin/analysts/performance")),
};
