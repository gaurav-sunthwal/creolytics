import { api } from "@/lib/api";
import type { Collection, ContactSource, ContactType, Entry } from "@/types/portal";

const id = encodeURIComponent;

export type QueuedEntry = Entry & { duplicateWarning: boolean; dmProof: string };
export type AnalystRow = {
  id: string; name: string; email: string; status: "active" | "invited" | "suspended"; inviteExpired: boolean; targetDaily: number; targetMonthly: number;
  niches: string[]; cities: string[]; entries: number; week: number; pending: number; approvalRate: number | null;
};
export const REJECT_REASONS = ["Brand or company account", "Fake or low-quality account", "Not based in India", "Outside our categories", "Duplicate", "Other"] as const;

export const portalService = {
  queue: () => api<QueuedEntry[]>("/admin/entries"),
  open: (creatorId: string) => api<void>(`/admin/entries/${id(creatorId)}/open`, { method: "POST" }),
  /** Every call is written to the audit log on the server. */
  reveal: (creatorId: string) => api<{ contacts: Partial<Record<ContactType, string>>; sources: Partial<Record<ContactType, ContactSource>> }>(`/admin/creators/${id(creatorId)}/contacts/reveal`, { method: "POST" }),
  link: (creatorId: string) => api<{ url: string; expiresAt: number }>(`/admin/creators/${id(creatorId)}/link`, { method: "POST" }),
  review: (creatorId: string, decision: "approve" | "reject" | "changes", v: { comment: string; reason?: string; category?: string; fieldComments?: Record<string, string> }) =>
    api<void>(`/admin/entries/${id(creatorId)}/review`, { method: "POST", json: { decision, ...v } }),
  collection: () => api<Collection>("/admin/collection"),
  spotCheck: () => api<Entry[]>("/admin/spot-check"),
  analysts: () => api<AnalystRow[]>("/admin/analysts"),
  updateAnalyst: (analystId: string, patch: Partial<Pick<AnalystRow, "targetDaily" | "targetMonthly" | "niches" | "cities">>) => api<void>(`/admin/analysts/${id(analystId)}`, { method: "PATCH", json: patch }),
  suspend: (analystId: string, suspended: boolean) => api<void>(`/admin/analysts/${id(analystId)}/suspend`, { method: "POST", json: { suspended } }),
};
