import { CATEGORIES } from "@/data/mock/options";
import { monthly } from "@/data/mock/team";
import { DAY, latestRequest, peakUnlocksPerHour, stillLocked, type CreatorPatch } from "@/lib/store";
import type { Client, Creator, Decision, ListRequest, Settings, State } from "@/types";
import { api, apiEnabled } from "@/lib/api";
import { ADMIN, creatorsByIds, isLive, newest, perDay, read, write } from "./core";

const months = (values: number[]) =>
  values.map((value, i) => {
    const now = new Date();
    return { month: new Date(now.getFullYear(), now.getMonth() - (values.length - 1 - i), 1).toLocaleString("en-IN", { month: "short" }), value };
  });

function withClient(s: State, r: ListRequest) {
  const client = s.clients.find((c) => c.id === r.clientId)!;
  return { ...r, client, creators: creatorsByIds(s, r.creatorIds), cost: stillLocked(s, client.id, r.creatorIds).length, peak: peakUnlocksPerHour(s, client.id), flagAt: s.settings.flagPerHour };
}

const nameKey = (c: Creator) => c.name.toLowerCase();

const mockAdminService = {
  overview: () =>
    read((s) => {
      const live = s.creators.filter(isLive);
      return {
        total: s.creators.length,
        live: live.length,
        pending: s.creators.filter((c) => c.status === "pending").length,
        pendingLists: s.requests.filter((r) => r.status === "pending").length,
        clients: s.clients.length,
        creditsSpent: s.unlocks.length,
        flagged: s.clients.filter((c) => peakUnlocksPerHour(s, c.id) >= s.settings.flagPerHour && c.status === "active"),
        revenue: months(monthly.revenue),
        signups: months(monthly.signups),
        byCategory: CATEGORIES.map((name) => ({ name, count: live.filter((c) => c.category === name).length })).sort((a, b) => b.count - a.count),
        unlocks: perDay(s.unlocks.map((u) => u.at), 14),
        recent: s.audit.slice(0, 6),
      };
    }),

  entryQueue: () => read((s) => s.creators.filter((c) => c.status === "pending").sort((a, b) => a.addedAt - b.addedAt)),
  requestQueue: () =>
    read((s) => ({
      pending: s.requests.filter((r) => r.status === "pending").sort((a, b) => a.at - b.at).map((r) => withClient(s, r)),
      decided: newest(s.requests.filter((r) => r.status !== "pending")).map((r) => withClient(s, r)),
    })),
  reviewCreator: (creatorId: string, decision: Decision, comment: string) =>
    write({ type: "reviewCreator", creatorId, decision, comment, actor: ADMIN }, "Someone else already decided this entry."),
  reviewRequest: (requestId: string, approve: boolean, comment: string) =>
    write({ type: "reviewRequest", requestId, approve, comment, actor: ADMIN }, "This request can't be approved. It may already be decided, or the client is short of credits."),

  creators: () => read((s) => [...s.creators].sort((a, b) => b.addedAt - a.addedAt)),
  /** Records that share a name are probably the same person under an old handle. */
  duplicates: () =>
    read((s) => {
      const groups = Map.groupBy(s.creators.filter((c) => c.status !== "rejected"), nameKey);
      return [...groups.values()].filter((g) => g.length > 1).map((g) => [...g].sort((a, b) => b.lastVerifiedAt - a.lastVerifiedAt));
    }),
  editCreator: (creatorId: string, patch: CreatorPatch) => write({ type: "editCreator", creatorId, patch, actor: ADMIN }),
  setCreatorActive: (creatorId: string, active: boolean) => write({ type: "setCreatorActive", creatorId, active, actor: ADMIN }),
  merge: (keepId: string, dropId: string) => write({ type: "mergeCreators", keepId, dropId, actor: ADMIN }),

  clients: () =>
    read((s) =>
      s.clients.map((c) => ({
        ...c,
        unlocks: s.unlocks.filter((u) => u.clientId === c.id).length,
        seatsUsed: Math.max(1, s.members.filter((m) => m.clientId === c.id).length),
        peak: peakUnlocksPerHour(s, c.id),
        flagged: peakUnlocksPerHour(s, c.id) >= s.settings.flagPerHour,
        flagAt: s.settings.flagPerHour,
        openRequest: s.lists.some((l) => l.clientId === c.id && latestRequest(s, l.id)?.status === "pending"),
      })),
    ),
  setClientStatus: (clientId: string, status: Client["status"]) => write({ type: "setClientStatus", clientId, status, actor: ADMIN }),
  addCredits: (clientId: string, credits: number) => write({ type: "addCredits", clientId, credits, actor: ADMIN }, "Enter a whole number above 0."),

  analysts: () =>
    read((s) =>
      s.analysts.map((a) => {
        const own = s.creators.filter((c) => c.verifiedBy === a.name);
        const decided = own.filter((c) => ["live", "inactive", "rejected"].includes(c.status));
        return {
          ...a,
          entries: own.length,
          week: own.filter((c) => Date.now() - c.addedAt < 7 * DAY).length,
          pending: own.filter((c) => c.status === "pending").length,
          approvalRate: decided.length ? Math.round((decided.filter((c) => c.status !== "rejected").length / decided.length) * 100) : null,
        };
      }),
    ),
  inviteAnalyst: (name: string, email: string) => write({ type: "inviteAnalyst", name, email, actor: ADMIN }, "An analyst with this email already exists."),

  audit: () => read((s) => s.audit),
  logExport: (rows: number) => write({ type: "exportAudit", count: rows, actor: ADMIN }),
  settings: () => read((s) => s.settings),
  updateSettings: (settings: Settings) => write({ type: "updateSettings", settings, actor: ADMIN }),
};

type M = typeof mockAdminService;
type R<K extends keyof M> = Awaited<ReturnType<M[K]>>;
const id = encodeURIComponent;
const post = (path: string, json?: unknown) => api<void>(path, { method: "POST", json });

const apiAdminService: M = {
  overview: () => api<R<"overview">>("/admin/overview"),
  entryQueue: () => api<R<"entryQueue">>("/admin/entries"),
  requestQueue: () => api<R<"requestQueue">>("/admin/requests"),
  reviewCreator: (creatorId, decision, comment) => post(`/admin/entries/${id(creatorId)}/review`, { decision, comment }),
  reviewRequest: (requestId, approve, comment) => post(`/admin/requests/${id(requestId)}/review`, { approve, comment }),
  creators: () => api<R<"creators">>("/admin/creators"),
  duplicates: () => api<R<"duplicates">>("/admin/duplicates"),
  editCreator: (creatorId, patch) => api<void>(`/admin/creators/${id(creatorId)}`, { method: "PATCH", json: patch }),
  setCreatorActive: (creatorId, active) => post(`/admin/creators/${id(creatorId)}/active`, { active }),
  merge: (keepId, dropId) => post("/admin/merge", { keepId, dropId }),
  clients: () => api<R<"clients">>("/admin/clients"),
  setClientStatus: (clientId, status) => post(`/admin/clients/${id(clientId)}/status`, { status }),
  addCredits: (clientId, credits) => post(`/admin/clients/${id(clientId)}/credits`, { credits }),
  analysts: () => api<R<"analysts">>("/admin/analysts"),
  inviteAnalyst: (name, email) => post("/admin/analysts", { name, email }),
  audit: () => api<R<"audit">>("/admin/audit"),
  logExport: (count) => post("/admin/audit/export", { count }),
  settings: () => api<R<"settings">>("/admin/settings"),
  updateSettings: (settings) => api<void>("/admin/settings", { method: "PUT", json: settings }),
};

export const adminService = apiEnabled ? apiAdminService : mockAdminService;
