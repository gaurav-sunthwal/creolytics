import { demoUsers, plans } from "../../config/site.ts";
import { DAY, DEMO_CLIENT_ID, demoIp, HOUR } from "../../lib/store.ts";
import type { AuditEvent, Client, Invoice, ListRequest, Role, Settings, Shortlist, State, Unlock } from "../../types/index.ts";
import { mockCreators } from "./creators.ts";
import { analystRows, clientRows } from "./team.ts";

const MIN = 60_000;
const ADMIN = demoUsers.admin.name;
const SEED_EVENTS = 200;

export const defaultSettings: Settings = {
  plans: plans.map(({ name, price, credits }) => ({ name, price, credits })),
  flagPerHour: 25,
  blockPerHour: 50,
  reverifyDays: 60,
  permissions: {
    "Search creators": { client: true, analyst: false, admin: true },
    "Unlock creators": { client: true, analyst: false, admin: false },
    "Add creators": { client: false, analyst: true, admin: false },
    "Approve entries and lists": { client: false, analyst: false, admin: true },
    "Export the audit log": { client: false, analyst: false, admin: true },
  },
};

/** Builds the starting state. Dates are offsets from `now`, so the demo always looks current. */
export function seed(now: number): State {
  const creators = mockCreators(now);
  const live = creators.filter((c) => c.status === "live");
  // Rotating one array guarantees a client never unlocks the same creator twice.
  const pick = (from: number, count: number) => Array.from({ length: count }, (_, i) => live[(from + i) % live.length].id);

  const list = (id: string, clientId: string, name: string, creatorIds: string[], daysAgo: number): Shortlist =>
    ({ id, clientId, name, creatorIds, notes: {}, createdAt: now - daysAgo * DAY });
  const lists: Shortlist[] = [
    { ...list("ls_winter", DEMO_CLIENT_ID, "Winter layers", pick(40, 5), 2), notes: { [pick(40, 1)[0]]: "Ask about a three-reel package." } },
    list("ls_republic", DEMO_CLIENT_ID, "Republic Day edit", pick(60, 6), 9),
    list("ls_office", DEMO_CLIENT_ID, "Office wear trial", pick(74, 3), 16),
    list("ls_summer", "CL-1017", "Summer launch, tier 2 cities", pick(0, 8), 1),
    list("ls_roster", "CL-1029", "Full roster", pick(0, 40), 0.15),
    list("ls_reels", "CL-1051", "Skincare client, round one", pick(20, 12), 4),
  ];
  const request = (id: string, l: Shortlist, campaign: string, purpose: string, startInDays: number, at: number): ListRequest => ({
    id, clientId: l.clientId, listId: l.id, listName: l.name, creatorIds: l.creatorIds, campaign, purpose,
    startDate: new Date(now + startInDays * DAY).toISOString().slice(0, 10), status: "pending", at,
  });
  const requests: ListRequest[] = [
    request("rq_roster", lists[4], "General outreach", "Need everyone you have for our records.", 3, now - 2 * HOUR),
    request("rq_summer", lists[3], "Summer launch", "Eight creators for a launch in Indore, Surat and Lucknow.", 45, now - 5 * HOUR),
    { ...request("rq_republic", lists[1], "Republic Day edit", "Final outreach for our 26 January campaign.", 30, now - 8 * DAY), status: "approved", decidedAt: now - 8 * DAY + 3 * HOUR, comment: "Campaign brief checked. Good to go." },
    { ...request("rq_office", lists[2], "Office wear trial", "Testing a few creators.", 10, now - 15 * DAY), status: "rejected", decidedAt: now - 15 * DAY + 5 * HOUR, comment: "Please add the campaign dates and the products you plan to send." },
    { ...request("rq_reels", lists[5], "Monsoon skincare", "Outreach for our client's new face wash.", 14, now - 3 * DAY), status: "approved", decidedAt: now - 3 * DAY + 2 * HOUR },
  ];

  const unlocks: Unlock[] = [lists[1], lists[5]].flatMap((l) =>
    l.creatorIds.map((creatorId) => ({ clientId: l.clientId, creatorId, at: requests.find((r) => r.listId === l.id)!.decidedAt!, via: "list" as const })),
  );
  clientRows.forEach((client, n) => {
    // Starts past the creators that came with this client's approved list.
    // The demo client starts later, so the newest creators are still locked on its dashboard.
    const from = n === 0 ? 12 : n === 6 ? 33 : n * 9;
    pick(from, client.unlocks).forEach((creatorId, i) =>
      unlocks.push({ clientId: client.id, creatorId, at: now - ((i * 13 * 24) / client.unlocks + 5 + ((i * 7) % 9) / 3) * HOUR - n * 11 * MIN, via: "single" }),
    );
    pick(from + client.unlocks, client.burst ?? 0).forEach((creatorId, i) =>
      unlocks.push({ clientId: client.id, creatorId, at: now - 4 * HOUR + i * 1.4 * MIN, via: "single" }),
    );
  });

  const clients: Client[] = clientRows.map(({ id, company, type, plan, seats, activeMinutesAgo }) => ({
    id, company, type, plan, seats, status: "active", lastActiveAt: now - activeMinutesAgo * MIN,
    credits: plans.find((p) => p.name === plan)!.credits - unlocks.filter((u) => u.clientId === id).length,
  }));

  const handle = Object.fromEntries(creators.map((c) => [c.id, `@${c.handle}`]));
  const company = Object.fromEntries(clients.map((c) => [c.id, c.company]));
  const event = (at: number, actor: string, role: Role, action: string, detail: string) => ({ at, actor, role, action, detail, ip: demoIp(actor) });
  const audit: AuditEvent[] = [
    ...creators.flatMap((c) => [
      event(c.addedAt, c.verifiedBy, "analyst", "Creator added", handle[c.id]),
      ...(c.decidedAt
        ? [event(c.decidedAt, ADMIN, "admin", c.status === "rejected" ? "Creator rejected" : c.status === "changes" ? "Changes requested" : "Creator approved", handle[c.id])]
        : []),
    ]),
    ...unlocks.filter((u) => u.via === "single").map((u) => event(u.at, company[u.clientId], "client", "Creator unlocked", `${handle[u.creatorId]} for 1 credit`)),
    ...lists.map((l) => event(l.createdAt, company[l.clientId], "client", "Shortlist created", l.name)),
    ...requests.flatMap((r) => [
      event(r.at, company[r.clientId], "client", "Approved list requested", `${r.listName}, ${r.creatorIds.length} creators`),
      ...(r.decidedAt ? [event(r.decidedAt, ADMIN, "admin", r.status === "approved" ? "List approved" : "List rejected", `${r.listName}, ${company[r.clientId]}`)] : []),
    ]),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, SEED_EVENTS)
    .map((e, i) => ({ ...e, id: `log_seed_${i}` }));

  const invoices: Invoice[] = [0, 1, 2, 3].map((i) => ({
    id: `INV-${2048 - i * 37}`, clientId: DEMO_CLIENT_ID, at: now - (9 + i * 30) * DAY,
    item: i === 2 ? "25 credit top-up" : "Growth plan", amount: null,
  }));

  return {
    creators, clients, unlocks, lists, requests, audit, invoices,
    analysts: analystRows,
    members: [
      { id: "mb_1", clientId: DEMO_CLIENT_ID, name: "Tara Bhandari", email: "tara@tarathread.example", role: "Owner", status: "active" },
      { id: "mb_2", clientId: DEMO_CLIENT_ID, name: "Nikhil Rane", email: "nikhil@tarathread.example", role: "Member", status: "active" },
    ],
    searches: [],
    settings: defaultSettings,
    readAt: { client: now - 30 * DAY, analyst: now - 30 * DAY, admin: now - DAY },
  };
}
