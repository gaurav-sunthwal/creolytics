import type {
  AuditEvent, Client, Creator, Decision, Filters, ListRequest, Role, Settings, Shortlist, State,
} from "../types/index.ts";

export const DEMO_CLIENT_ID = "CL-1042";
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export type NewCreator = Omit<Creator, "id" | "addedAt" | "lastVerifiedAt" | "status" | "reviewComment" | "report" | "decidedAt">;
export type CreatorPatch = Partial<Omit<Creator, "id" | "status" | "addedAt">>;

export type Action =
  | { type: "addCreator"; creator: NewCreator }
  | { type: "resubmitCreator"; creatorId: string; patch: CreatorPatch; actor: string }
  | { type: "reviewCreator"; creatorId: string; decision: Decision; comment: string; actor: string }
  | { type: "reverifyCreator"; creatorId: string; patch: CreatorPatch; actor: string }
  | { type: "reportCreator"; clientId: string; creatorId: string; reason: string }
  | { type: "editCreator"; creatorId: string; patch: CreatorPatch; actor: string }
  | { type: "setCreatorActive"; creatorId: string; active: boolean; actor: string }
  | { type: "mergeCreators"; keepId: string; dropId: string; actor: string }
  | { type: "unlock"; clientId: string; creatorId: string }
  | { type: "createList"; clientId: string; name: string; creatorIds: string[] }
  | { type: "renameList"; listId: string; name: string }
  | { type: "deleteList"; listId: string }
  | { type: "addToList"; listId: string; creatorIds: string[] }
  | { type: "removeFromList"; listId: string; creatorId: string }
  | { type: "setListNote"; listId: string; creatorId: string; note: string }
  | { type: "requestList"; listId: string; campaign: string; purpose: string; startDate: string }
  | { type: "reviewRequest"; requestId: string; approve: boolean; comment: string; actor: string }
  | { type: "saveSearch"; clientId: string; name: string; filters: Filters }
  | { type: "deleteSearch"; searchId: string }
  | { type: "topUp"; clientId: string; credits: number; price: number | null }
  | { type: "changePlan"; clientId: string; plan: Client["plan"]; seats: number }
  | { type: "renameClient"; clientId: string; company: string }
  | { type: "inviteMember"; clientId: string; name: string; email: string }
  | { type: "removeMember"; memberId: string }
  | { type: "setClientStatus"; clientId: string; status: Client["status"]; actor: string }
  | { type: "addCredits"; clientId: string; credits: number; actor: string }
  | { type: "inviteAnalyst"; name: string; email: string; actor: string }
  | { type: "updateSettings"; settings: Settings; actor: string }
  | { type: "exportAudit"; count: number; actor: string }
  | { type: "markRead"; role: Role };

export const isUnlocked = (s: State, clientId: string, creatorId: string) =>
  s.unlocks.some((u) => u.clientId === clientId && u.creatorId === creatorId);

export const latestRequest = (s: State, listId: string): ListRequest | undefined =>
  s.requests.filter((r) => r.listId === listId).sort((a, b) => b.at - a.at)[0];

/** A list is frozen once it is with the admin or approved. */
export const isListLocked = (s: State, listId: string) =>
  ["pending", "approved"].includes(latestRequest(s, listId)?.status ?? "");

export const stillLocked = (s: State, clientId: string, creatorIds: string[]) =>
  creatorIds.filter((id) => !isUnlocked(s, clientId, id));

/** Most unlocks made one by one inside any 60-minute window. Approved lists don't count. */
export function peakUnlocksPerHour(s: State, clientId: string) {
  const times = s.unlocks
    .filter((u) => u.clientId === clientId && u.via === "single")
    .map((u) => u.at)
    .sort((a, b) => a - b);
  let start = 0;
  return times.reduce((max, t, i) => {
    while (t - times[start] > HOUR) start++;
    return Math.max(max, i - start + 1);
  }, 0);
}

/** Why this client can't unlock right now, in words the client can act on. */
export function unlockBlocker(s: State, clientId: string, at: number): string | undefined {
  const client = s.clients.find((c) => c.id === clientId);
  if (!client) return "This account no longer exists.";
  if (client.status === "suspended") return "Your account is suspended. Contact support to restore it.";
  if (client.status === "limited") return "Unlocks are paused on your account while our team reviews recent activity.";
  if (!s.settings.permissions["Unlock creators"]?.client) return "An admin has turned off unlocks for clients.";
  if (client.credits < 1) return "You're out of credits. Top up or move to a bigger plan.";
  const lastHour = s.unlocks.filter((u) => u.clientId === clientId && u.via === "single" && at - u.at < HOUR).length;
  if (lastHour >= s.settings.blockPerHour) return `You've reached the limit of ${s.settings.blockPerHour} unlocks an hour. Try again later.`;
}

/** Rejected handles can be submitted again. */
export const findDuplicate = (s: State, handle: string) =>
  s.creators.find((c) => c.status !== "rejected" && c.handle.toLowerCase() === handle.toLowerCase());

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Demo addresses from the range reserved for documentation. The same person always has the same one. */
export function demoIp(actor: string) {
  let h = 7;
  for (const ch of actor) h = (h * 31 + ch.charCodeAt(0)) % 250;
  return `203.0.113.${h + 2}`;
}

const DECISIONS = {
  approve: { status: "live", log: "Creator approved" },
  reject: { status: "rejected", log: "Creator rejected" },
  changes: { status: "changes", log: "Changes requested" },
} as const;

/** Returns the same object when the action is not allowed, so callers can tell nothing happened. */
export function reduce(s: State, a: Action, id: string, at: number): State {
  const log = (actor: string, role: Role, action: string, detail: string): { audit: AuditEvent[] } => ({
    audit: [{ id: `log_${id}`, at, actor, role, action, detail, ip: demoIp(actor) }, ...s.audit],
  });
  const company = (clientId: string) => s.clients.find((c) => c.id === clientId)?.company ?? clientId;
  const creatorOf = (creatorId: string) => s.creators.find((c) => c.id === creatorId);
  const patchCreator = (target: Creator, patch: Partial<Creator>) =>
    s.creators.map((c) => (c.id === target.id ? { ...c, ...patch } : c));
  const patchClient = (clientId: string, patch: Partial<Client>) =>
    s.clients.map((c) => (c.id === clientId ? { ...c, ...patch } : c));
  const patchList = (listId: string, patch: Partial<Shortlist>) =>
    s.lists.map((l) => (l.id === listId ? { ...l, ...patch } : l));
  const touched = (clientId: string) => patchClient(clientId, { lastActiveAt: at });

  switch (a.type) {
    case "addCreator": {
      if (findDuplicate(s, a.creator.handle)) return s;
      const creator: Creator = { ...a.creator, id: `cr_${id}`, addedAt: at, lastVerifiedAt: at, status: "pending" };
      return { ...s, creators: [creator, ...s.creators], ...log(creator.verifiedBy, "analyst", "Creator added", `@${creator.handle}`) };
    }
    case "resubmitCreator": {
      const creator = creatorOf(a.creatorId);
      if (!creator || !["changes", "rejected"].includes(creator.status)) return s;
      const twin = findDuplicate(s, creator.handle);
      if (twin && twin.id !== creator.id) return s;
      return {
        ...s,
        creators: patchCreator(creator, { ...a.patch, status: "pending", reviewComment: undefined, lastVerifiedAt: at }),
        ...log(a.actor, "analyst", "Creator resubmitted", `@${creator.handle}`),
      };
    }
    case "reviewCreator": {
      const creator = creatorOf(a.creatorId);
      if (creator?.status !== "pending" || (a.decision !== "approve" && !a.comment)) return s;
      const { status, log: text } = DECISIONS[a.decision];
      return {
        ...s,
        creators: patchCreator(creator, { status, reviewComment: a.comment || undefined, decidedAt: at }),
        ...log(a.actor, "admin", text, `@${creator.handle}`),
      };
    }
    case "reverifyCreator": {
      const creator = creatorOf(a.creatorId);
      if (creator?.status !== "live") return s;
      return {
        ...s,
        creators: patchCreator(creator, { ...a.patch, lastVerifiedAt: at, report: undefined }),
        ...log(a.actor, "analyst", "Creator re-verified", `@${creator.handle}`),
      };
    }
    case "reportCreator": {
      const creator = creatorOf(a.creatorId);
      if (creator?.status !== "live" || creator.report || !a.reason) return s;
      return {
        ...s,
        creators: patchCreator(creator, { report: { reason: a.reason, at } }),
        ...log(company(a.clientId), "client", "Incorrect data reported", `@${creator.handle}`),
      };
    }
    case "editCreator": {
      const creator = creatorOf(a.creatorId);
      if (!creator) return s;
      return { ...s, creators: patchCreator(creator, a.patch), ...log(a.actor, "admin", "Creator edited", `@${creator.handle}`) };
    }
    case "setCreatorActive": {
      const creator = creatorOf(a.creatorId);
      if (creator?.status !== (a.active ? "inactive" : "live")) return s;
      return {
        ...s,
        creators: patchCreator(creator, { status: a.active ? "live" : "inactive" }),
        ...log(a.actor, "admin", a.active ? "Creator reactivated" : "Creator deactivated", `@${creator.handle}`),
      };
    }
    case "mergeCreators": {
      const keep = creatorOf(a.keepId);
      const drop = creatorOf(a.dropId);
      if (!keep || !drop || keep.id === drop.id) return s;
      const swap = (ids: string[]) => [...new Set(ids.map((x) => (x === drop.id ? keep.id : x)))];
      const seen = new Set<string>();
      return {
        ...s,
        creators: s.creators.filter((c) => c.id !== drop.id),
        // A client that paid for either record keeps access to the one that stays.
        unlocks: s.unlocks
          .map((u) => (u.creatorId === drop.id ? { ...u, creatorId: keep.id } : u))
          .filter((u) => {
            const key = `${u.clientId}/${u.creatorId}`;
            return !seen.has(key) && seen.add(key);
          }),
        lists: s.lists.map((l) => {
          const { [drop.id]: moved, ...notes } = l.notes;
          return { ...l, creatorIds: swap(l.creatorIds), notes: moved && !notes[keep.id] ? { ...notes, [keep.id]: moved } : notes };
        }),
        requests: s.requests.map((r) => ({ ...r, creatorIds: swap(r.creatorIds) })),
        ...log(a.actor, "admin", "Duplicates merged", `@${drop.handle} into @${keep.handle}`),
      };
    }
    case "unlock": {
      const client = s.clients.find((c) => c.id === a.clientId);
      const creator = creatorOf(a.creatorId);
      if (!client || creator?.status !== "live" || isUnlocked(s, client.id, creator.id) || unlockBlocker(s, client.id, at)) return s;
      return {
        ...s,
        clients: patchClient(client.id, { credits: client.credits - 1, lastActiveAt: at }),
        unlocks: [...s.unlocks, { clientId: client.id, creatorId: creator.id, at, via: "single" }],
        ...log(client.company, "client", "Creator unlocked", `@${creator.handle} for 1 credit`),
      };
    }
    case "createList":
      return {
        ...s,
        clients: touched(a.clientId),
        lists: [{ id: `ls_${id}`, clientId: a.clientId, name: a.name, creatorIds: a.creatorIds, notes: {}, createdAt: at }, ...s.lists],
        ...log(company(a.clientId), "client", "Shortlist created", a.name),
      };
    case "renameList": {
      const list = s.lists.find((l) => l.id === a.listId);
      if (!list || !a.name) return s;
      return { ...s, lists: patchList(list.id, { name: a.name }), ...log(company(list.clientId), "client", "Shortlist renamed", `${list.name} to ${a.name}`) };
    }
    case "deleteList": {
      const list = s.lists.find((l) => l.id === a.listId);
      if (!list || latestRequest(s, list.id)?.status === "pending") return s;
      return { ...s, lists: s.lists.filter((l) => l !== list), ...log(company(list.clientId), "client", "Shortlist deleted", list.name) };
    }
    case "addToList": {
      const list = s.lists.find((l) => l.id === a.listId);
      const added = a.creatorIds.filter((x) => !list?.creatorIds.includes(x));
      if (!list || !added.length || isListLocked(s, list.id)) return s;
      return {
        ...s,
        lists: patchList(list.id, { creatorIds: [...list.creatorIds, ...added] }),
        ...log(company(list.clientId), "client", "Added to shortlist", `${plural(added.length, "creator")}, ${list.name}`),
      };
    }
    case "removeFromList": {
      const list = s.lists.find((l) => l.id === a.listId);
      if (!list?.creatorIds.includes(a.creatorId) || isListLocked(s, list.id)) return s;
      return {
        ...s,
        lists: patchList(list.id, { creatorIds: list.creatorIds.filter((x) => x !== a.creatorId) }),
        ...log(company(list.clientId), "client", "Removed from shortlist", `@${creatorOf(a.creatorId)?.handle}, ${list.name}`),
      };
    }
    case "setListNote": {
      const list = s.lists.find((l) => l.id === a.listId);
      if (!list) return s;
      return { ...s, lists: patchList(list.id, { notes: { ...list.notes, [a.creatorId]: a.note } }) };
    }
    case "requestList": {
      const list = s.lists.find((l) => l.id === a.listId);
      const client = s.clients.find((c) => c.id === list?.clientId);
      if (!list || !list.creatorIds.length || client?.status !== "active" || isListLocked(s, list.id)) return s;
      const request: ListRequest = {
        id: `rq_${id}`, clientId: list.clientId, listId: list.id, listName: list.name, creatorIds: list.creatorIds,
        campaign: a.campaign, purpose: a.purpose, startDate: a.startDate, status: "pending", at,
      };
      return {
        ...s,
        clients: touched(list.clientId),
        requests: [request, ...s.requests],
        ...log(client.company, "client", "Approved list requested", `${list.name}, ${plural(list.creatorIds.length, "creator")}`),
      };
    }
    case "reviewRequest": {
      const request = s.requests.find((r) => r.id === a.requestId);
      const client = s.clients.find((c) => c.id === request?.clientId);
      if (request?.status !== "pending" || !client || (!a.approve && !a.comment)) return s;
      const locked = stillLocked(s, client.id, request.creatorIds);
      if (a.approve && client.credits < locked.length) return s;
      const charged = a.approve ? locked : [];
      return {
        ...s,
        requests: s.requests.map((r) =>
          r === request ? { ...r, status: a.approve ? "approved" : "rejected", comment: a.comment || undefined, decidedAt: at } : r,
        ),
        clients: patchClient(client.id, { credits: client.credits - charged.length }),
        unlocks: [...s.unlocks, ...charged.map((creatorId) => ({ clientId: client.id, creatorId, at, via: "list" as const }))],
        ...log(
          a.actor, "admin", a.approve ? "List approved" : "List rejected",
          `${request.listName}, ${client.company}${charged.length ? `, ${plural(charged.length, "credit")}` : ""}`,
        ),
      };
    }
    case "saveSearch":
      return { ...s, searches: [{ id: `ss_${id}`, clientId: a.clientId, name: a.name, filters: a.filters }, ...s.searches], ...log(company(a.clientId), "client", "Search saved", a.name) };
    case "deleteSearch":
      return { ...s, searches: s.searches.filter((x) => x.id !== a.searchId) };
    case "topUp": {
      const client = s.clients.find((c) => c.id === a.clientId);
      if (!client || !(a.credits > 0)) return s;
      return {
        ...s,
        clients: patchClient(client.id, { credits: client.credits + a.credits }),
        invoices: [{ id: `INV-${id.slice(-5).toUpperCase()}`, clientId: client.id, at, item: `${a.credits} credit top-up`, amount: a.price }, ...s.invoices],
        ...log(client.company, "client", "Credits bought", plural(a.credits, "credit")),
      };
    }
    case "changePlan": {
      const client = s.clients.find((c) => c.id === a.clientId);
      const plan = s.settings.plans.find((p) => p.name === a.plan);
      if (!client || !plan || client.plan === a.plan) return s;
      const old = s.settings.plans.find((p) => p.name === client.plan)!;
      const gained = Math.max(0, plan.credits - old.credits);
      return {
        ...s,
        clients: patchClient(client.id, { plan: plan.name, seats: a.seats, credits: client.credits + gained }),
        invoices: [{ id: `INV-${id.slice(-5).toUpperCase()}`, clientId: client.id, at, item: `${plan.name} plan`, amount: plan.price }, ...s.invoices],
        ...log(client.company, "client", "Plan changed", `${client.plan} to ${plan.name}`),
      };
    }
    case "renameClient":
      if (!a.company) return s;
      return { ...s, clients: patchClient(a.clientId, { company: a.company }), ...log(a.company, "client", "Company details updated", a.company) };
    case "inviteMember": {
      const client = s.clients.find((c) => c.id === a.clientId);
      const team = s.members.filter((m) => m.clientId === a.clientId);
      if (!client || team.length >= client.seats || team.some((m) => m.email.toLowerCase() === a.email.toLowerCase())) return s;
      return {
        ...s,
        members: [...s.members, { id: `mb_${id}`, clientId: client.id, name: a.name, email: a.email, role: "Member", status: "invited" }],
        ...log(client.company, "client", "Member invited", a.email),
      };
    }
    case "removeMember": {
      const member = s.members.find((m) => m.id === a.memberId);
      if (!member || member.role === "Owner") return s;
      return { ...s, members: s.members.filter((m) => m !== member), ...log(company(member.clientId), "client", "Member removed", member.email) };
    }
    case "setClientStatus": {
      const client = s.clients.find((c) => c.id === a.clientId);
      if (!client || client.status === a.status) return s;
      const text = { active: "Client restored", limited: "Client unlocks paused", suspended: "Client suspended" }[a.status];
      return { ...s, clients: patchClient(client.id, { status: a.status }), ...log(a.actor, "admin", text, client.company) };
    }
    case "addCredits": {
      const client = s.clients.find((c) => c.id === a.clientId);
      if (!client || !Number.isInteger(a.credits) || a.credits < 1) return s;
      return {
        ...s,
        clients: patchClient(client.id, { credits: client.credits + a.credits }),
        ...log(a.actor, "admin", "Credits added", `${client.company}, ${plural(a.credits, "credit")}`),
      };
    }
    case "inviteAnalyst":
      if (s.analysts.some((x) => x.email.toLowerCase() === a.email.toLowerCase())) return s;
      return {
        ...s,
        analysts: [...s.analysts, { id: `AN-${id}`, name: a.name, email: a.email, avgMinutes: 0, weeklyTarget: 10, status: "invited" }],
        ...log(a.actor, "admin", "Analyst invited", a.email),
      };
    case "updateSettings":
      return { ...s, settings: a.settings, ...log(a.actor, "admin", "Settings changed", "Plans, limits or roles") };
    case "exportAudit":
      return { ...s, ...log(a.actor, "admin", "Audit log exported", plural(a.count, "event")) };
    case "markRead":
      return { ...s, readAt: { ...s.readAt, [a.role]: at } };
  }
}
