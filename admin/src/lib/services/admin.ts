import { api } from "@/lib/api";
import type { Analyst, AuditEvent, Client, Creator, CreatorPatch, Decision, ListRequest, Settings } from "@/types";

type ByMonth = { month: string; value: number }[];
type Overview = {
  total: number; live: number; pending: number; pendingLists: number; clients: number; creditsSpent: number; flagged: (Client & { peak: number })[];
  revenue: ByMonth; signups: ByMonth; byCategory: { name: string; count: number }[]; unlocks: { day: string; count: number }[]; recent: AuditEvent[];
};
type QueuedRequest = ListRequest & { client: Client; creators: Creator[]; cost: number; peak: number; flagAt: number };
type ClientRow = Client & { unlocks: number; seatsUsed: number; peak: number; flagged: boolean; flagAt: number; openRequest: boolean };
export type Message = { id: string; kind: "contact" | "demo"; name: string; email: string; company: string; message: string; wanted: string; at: number; done: boolean };

const id = encodeURIComponent;
const post = (path: string, json?: unknown) => api<void>(path, { method: "POST", json });

export const adminService = {
  overview: () => api<Overview>("/admin/overview"),
  entryQueue: () => api<Creator[]>("/admin/entries"),
  requestQueue: () => api<{ pending: QueuedRequest[]; decided: QueuedRequest[] }>("/admin/requests"),
  reviewCreator: (creatorId: string, decision: Decision, comment: string) => post(`/admin/entries/${id(creatorId)}/review`, { decision, comment }),
  reviewRequest: (requestId: string, approve: boolean, comment: string) => post(`/admin/requests/${id(requestId)}/review`, { approve, comment }),
  creators: () => api<Creator[]>("/admin/creators"),
  /** Records that share a name are probably the same person under an old handle. */
  duplicates: () => api<Creator[][]>("/admin/duplicates"),
  editCreator: (creatorId: string, patch: CreatorPatch) => api<void>(`/admin/creators/${id(creatorId)}`, { method: "PATCH", json: patch }),
  setCreatorActive: (creatorId: string, active: boolean) => post(`/admin/creators/${id(creatorId)}/active`, { active }),
  merge: (keepId: string, dropId: string) => post("/admin/merge", { keepId, dropId }),
  clients: () => api<ClientRow[]>("/admin/clients"),
  setClientStatus: (clientId: string, status: Client["status"]) => post(`/admin/clients/${id(clientId)}/status`, { status }),
  addCredits: (clientId: string, credits: number) => post(`/admin/clients/${id(clientId)}/credits`, { credits }),
  analysts: () => api<(Analyst & { entries: number; week: number; pending: number; approvalRate: number | null })[]>("/admin/analysts"),
  inviteAnalyst: (name: string, email: string) => post("/admin/analysts", { name, email }),
  messages: () => api<Message[]>("/admin/messages"),
  messageDone: (messageId: string) => post(`/admin/messages/${id(messageId)}/done`),
  audit: () => api<AuditEvent[]>("/admin/audit"),
  logExport: (count: number) => post("/admin/audit/export", { count }),
  settings: () => api<Settings>("/admin/settings"),
  updateSettings: (settings: Settings) => api<void>("/admin/settings", { method: "PUT", json: settings }),
};
