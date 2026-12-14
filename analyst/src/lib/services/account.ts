import { plans } from "@/config/site";
import { DAY, peakUnlocksPerHour } from "@/lib/store";
import type { Notification, PlanName, Role } from "@/types";
import { api, apiEnabled } from "@/lib/api";
import { ANALYST, CLIENT, newest, perDay, read, write } from "./core";

const mockBillingService = {
  summary: () =>
    read((s) => {
      const client = s.clients.find((c) => c.id === CLIENT)!;
      const mine = s.unlocks.filter((u) => u.clientId === CLIENT);
      return {
        client,
        plan: s.settings.plans.find((p) => p.name === client.plan)!,
        used: mine.length,
        usage: perDay(mine.map((u) => u.at), 14),
        invoices: newest(s.invoices.filter((i) => i.clientId === CLIENT)),
      };
    }),
  topUp: (credits: number, price: number | null) => write({ type: "topUp", clientId: CLIENT, credits, price }),
  changePlan: (plan: PlanName) =>
    write({ type: "changePlan", clientId: CLIENT, plan, seats: plans.find((p) => p.name === plan)!.seats }, "You're already on this plan."),
};

const mockAccountService = {
  get: () => read((s) => ({ client: s.clients.find((c) => c.id === CLIENT)!, members: s.members.filter((m) => m.clientId === CLIENT) })),
  rename: (company: string) => write({ type: "renameClient", clientId: CLIENT, company }),
  invite: (name: string, email: string) =>
    write({ type: "inviteMember", clientId: CLIENT, name, email }, (s) => {
      const client = s.clients.find((c) => c.id === CLIENT)!;
      return s.members.filter((m) => m.clientId === CLIENT).length >= client.seats
        ? `All ${client.seats} seats are taken. Remove someone or move to a bigger plan.`
        : "This person is already on your team.";
    }),
  removeMember: (memberId: string) => write({ type: "removeMember", memberId }, "The owner can't be removed."),
};

const mockNotificationService = {
  list: (role: Role) =>
    read((s) => {
      const items: Notification[] = [];
      if (role === "client") {
        for (const r of s.requests)
          if (r.clientId === CLIENT && r.decidedAt)
            items.push({ id: r.id, at: r.decidedAt, title: `${r.listName} was ${r.status}`, text: r.comment ?? "Open it to see every contact.", href: "/app/requests" });
        const fresh = s.creators.filter((c) => c.status === "live" && Date.now() - c.addedAt < 7 * DAY);
        if (fresh.length) items.push({ id: "fresh", at: Math.max(...fresh.map((c) => c.addedAt)), title: `${fresh.length} new creators this week`, text: "All checked and ready to unlock.", href: "/app/discover?sort=newest" });
      }
      if (role === "analyst")
        for (const c of s.creators) {
          if (c.verifiedBy !== ANALYST) continue;
          if (c.report) items.push({ id: `${c.id}-report`, at: c.report.at, title: `A client reported ${c.name}`, text: c.report.reason, href: "/analyst/reverify" });
          if (c.decidedAt && c.status !== "pending" && Date.now() - c.decidedAt < 45 * DAY)
            items.push({ id: c.id, at: c.decidedAt, title: `${c.name}: ${c.status === "changes" ? "changes requested" : c.status === "rejected" ? "rejected" : "approved"}`, text: c.reviewComment ?? "Live in client search.", href: "/analyst/entries" });
        }
      if (role === "admin") {
        for (const r of s.requests)
          if (r.status === "pending") items.push({ id: r.id, at: r.at, title: `${s.clients.find((c) => c.id === r.clientId)?.company} asked for a list`, text: `${r.listName}, ${r.creatorIds.length} creators`, href: "/admin/approvals?tab=lists" });
        for (const c of s.creators)
          if (c.status === "pending") items.push({ id: c.id, at: c.addedAt, title: `${c.verifiedBy} added ${c.name}`, text: "Waiting for your check.", href: "/admin/approvals" });
        for (const c of s.clients)
          if (peakUnlocksPerHour(s, c.id) >= s.settings.flagPerHour) items.push({ id: c.id, at: c.lastActiveAt, title: `${c.company} is flagged`, text: `${peakUnlocksPerHour(s, c.id)} unlocks in one hour.`, href: "/admin/clients" });
      }
      const sorted = newest(items).slice(0, 8);
      return { items: sorted, unread: sorted.filter((i) => i.at > s.readAt[role]).length };
    }),
  markRead: (role: Role) => write({ type: "markRead", role }),
};

type R<T extends (...a: never[]) => unknown> = Awaited<ReturnType<T>>;

const apiBillingService: typeof mockBillingService = {
  summary: () => api<R<typeof mockBillingService.summary>>("/billing"),
  topUp: () => api<void>("/billing/top-up", { method: "POST" }),
  changePlan: () => api<void>("/billing/plan", { method: "POST" }),
};

const apiAccountService: typeof mockAccountService = {
  get: () => api<R<typeof mockAccountService.get>>("/account"),
  rename: (company) => api<void>("/account", { method: "PATCH", json: { company } }),
  invite: (name, email) => api<void>("/account/members", { method: "POST", json: { name, email } }),
  removeMember: (memberId) => api<void>(`/account/members/${encodeURIComponent(memberId)}`, { method: "DELETE" }),
};

// The API knows the role from the sign-in, so `role` isn't sent.
const apiNotificationService: typeof mockNotificationService = {
  list: () => api<R<typeof mockNotificationService.list>>("/notifications"),
  markRead: () => api<void>("/notifications/read", { method: "POST" }),
};

export const billingService = apiEnabled ? apiBillingService : mockBillingService;
export const accountService = apiEnabled ? apiAccountService : mockAccountService;
export const notificationService = apiEnabled ? apiNotificationService : mockNotificationService;
