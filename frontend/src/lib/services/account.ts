import { api } from "@/lib/api";
import type { Client, Invoice, Member, Notification, PlanName, Role, Settings } from "@/types";

type Summary = { client: Client; plan: Settings["plans"][number]; used: number; usage: { day: string; count: number }[]; invoices: Invoice[] };

export const billingService = {
  summary: () => api<Summary>("/billing"),
  changePlan: (_plan: PlanName) => api<void>("/billing/plan", { method: "POST" }), // Refused until online payments are connected.
};

export const accountService = {
  get: () => api<{ client: Client; members: Member[] }>("/account"),
  save: (company: string, phone?: string) => api<void>("/account", { method: "PATCH", json: { company, phone } }),
  invite: (name: string, email: string) => api<void>("/account/members", { method: "POST", json: { name, email } }),
  removeMember: (memberId: string) => api<void>(`/account/members/${encodeURIComponent(memberId)}`, { method: "DELETE" }),
};

/** The API knows the role from the sign-in, so `role` isn't sent. */
export const notificationService = {
  list: (_role: Role) => api<{ items: Notification[]; unread: number }>("/notifications"),
  markRead: (_role: Role) => api<void>("/notifications/read", { method: "POST" }),
};
