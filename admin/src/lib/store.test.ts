import assert from "node:assert/strict";
import { test } from "node:test";
import { seed } from "../data/mock/index.ts";
import type { State } from "../types/index.ts";
import { profileStats } from "./instagram.ts";
import { DEMO_CLIENT_ID as ME, isUnlocked, latestRequest, peakUnlocksPerHour, reduce, unlockBlocker, type Action, type NewCreator } from "./store.ts";

const NOW = Date.UTC(2026, 11, 13, 6);
const ADMIN = "Kavita Rao";
let n = 0;
const run = (s: State, a: Action) => reduce(s, a, `t${++n}`, NOW + n * 1000);
const credits = (s: State, id = ME) => s.clients.find((c) => c.id === id)!.credits;
const base = () => seed(NOW);
const lockedIds = (s: State) => s.creators.filter((c) => c.status === "live" && !isUnlocked(s, ME, c.id)).map((c) => c.id);
const newCreator: NewCreator = {
  ...profileStats("test.person"), name: "Test Person", handle: "test.person", category: "Food", city: "Pune", tier: "Metro", languages: ["Hindi"],
  gender: "Female", ratePerReel: 5000, ratePerStory: 1500, email: "a@b.example", phone: "", notes: "", dmProof: "", verifiedBy: "Meera Nair", isRising: false,
};
const request = { type: "requestList", campaign: "Diwali", purpose: "Outreach", startDate: "2027-01-10" } as const;

test("full demo flow: add, approve, unlock, shortlist, request, approve", () => {
  let s = run(base(), { type: "addCreator", creator: newCreator });
  const id = s.creators[0].id;
  assert.equal(run(s, { type: "addCreator", creator: { ...newCreator, handle: "TEST.person" } }), s, "duplicate blocked");
  assert.equal(run(s, { type: "unlock", clientId: ME, creatorId: id }), s, "pending creator can't be unlocked");

  s = run(s, { type: "reviewCreator", creatorId: id, decision: "approve", comment: "", actor: ADMIN });
  const other = lockedIds(s).find((x) => x !== id)!;
  const start = credits(s);
  s = run(s, { type: "unlock", clientId: ME, creatorId: id });
  assert.equal(credits(s), start - 1);
  assert.equal(run(s, { type: "unlock", clientId: ME, creatorId: id }), s, "no double charge");

  s = run(s, { type: "createList", clientId: ME, name: "Diwali Campaign", creatorIds: [id] });
  const listId = s.lists[0].id;
  s = run(s, { type: "addToList", listId, creatorIds: [id, other] });
  assert.deepEqual(s.lists[0].creatorIds, [id, other]);
  s = run(s, { ...request, listId });
  assert.equal(run(s, { type: "removeFromList", listId, creatorId: other }), s, "list is frozen while pending");
  assert.equal(run(s, { type: "deleteList", listId }), s, "a pending list can't be deleted");

  s = run(s, { type: "reviewRequest", requestId: s.requests[0].id, approve: true, comment: "", actor: ADMIN });
  assert.equal(latestRequest(s, listId)?.status, "approved");
  assert.ok(isUnlocked(s, ME, other));
  assert.equal(credits(s), start - 2, "only the still-locked creator is charged");
});

test("request changes sends the entry back, and the analyst can resubmit it", () => {
  let s = run(base(), { type: "addCreator", creator: newCreator });
  const creatorId = s.creators[0].id;
  assert.equal(run(s, { type: "reviewCreator", creatorId, decision: "changes", comment: "", actor: ADMIN }), s, "needs a comment");
  s = run(s, { type: "reviewCreator", creatorId, decision: "changes", comment: "Check the rate", actor: ADMIN });
  assert.equal(s.creators[0].status, "changes");
  s = run(s, { type: "resubmitCreator", creatorId, patch: { ratePerReel: 4000 }, actor: "Meera Nair" });
  assert.deepEqual([s.creators[0].status, s.creators[0].ratePerReel, s.creators[0].reviewComment], ["pending", 4000, undefined]);
});

test("approval is refused when the client can't pay for it, rejection is not", () => {
  const s = { ...base(), clients: base().clients.map((c) => ({ ...c, credits: 0 })) };
  const decide = (approve: boolean) => run(s, { type: "reviewRequest", requestId: "rq_summer", approve, comment: "No", actor: ADMIN });
  const summer = s.unlocks.filter((u) => u.clientId !== "CL-1017");
  const broke = { ...s, unlocks: summer };
  assert.equal(run(broke, { type: "reviewRequest", requestId: "rq_summer", approve: true, comment: "", actor: ADMIN }), broke);
  assert.equal(latestRequest(decide(false), "ls_summer")?.status, "rejected");
  assert.equal(credits(decide(false), "CL-1017"), 0);
});

test("suspended, limited and rate-limited clients can't unlock", () => {
  const s = base();
  const creatorId = lockedIds(s)[0];
  for (const status of ["limited", "suspended"] as const) {
    const held = run(s, { type: "setClientStatus", clientId: ME, status, actor: ADMIN });
    assert.equal(run(held, { type: "unlock", clientId: ME, creatorId }), held);
  }
  let fast: State = { ...s, settings: { ...s.settings, blockPerHour: 3 } };
  for (const id of lockedIds(s).slice(0, 5)) fast = run(fast, { type: "unlock", clientId: ME, creatorId: id });
  assert.equal(credits(s) - credits(fast), 3);
  assert.match(unlockBlocker(fast, ME, NOW + n * 1000) ?? "", /limit of 3/);
});

test("merging duplicates keeps access, list places and notes without double entries", () => {
  let s = base();
  const [keepId, dropId] = lockedIds(s);
  s = run(s, { type: "unlock", clientId: ME, creatorId: dropId });
  s = run(s, { type: "unlock", clientId: ME, creatorId: keepId });
  s = run(s, { type: "createList", clientId: ME, name: "Both", creatorIds: [dropId, keepId] });
  s = run(s, { type: "setListNote", listId: s.lists[0].id, creatorId: dropId, note: "Good fit" });
  s = run(s, { type: "mergeCreators", keepId, dropId, actor: ADMIN });
  assert.ok(!s.creators.some((c) => c.id === dropId));
  assert.equal(s.unlocks.filter((u) => u.clientId === ME && u.creatorId === keepId).length, 1);
  assert.deepEqual(s.lists[0].creatorIds, [keepId]);
  assert.equal(s.lists[0].notes[keepId], "Good fit");
});

test("team invites stop at the seat limit", () => {
  let s = base();
  for (let i = 0; i < 9; i++) s = run(s, { type: "inviteMember", clientId: ME, name: "A", email: `a${i}@x.example` });
  assert.equal(s.members.filter((m) => m.clientId === ME).length, s.clients.find((c) => c.id === ME)!.seats);
});

test("seed: sizes, unique handles, one flagged client, nobody overdrawn or double charged", () => {
  const s = base();
  assert.deepEqual([s.creators.length, s.clients.length, s.analysts.length, s.audit.length], [120, 8, 5, 200]);
  assert.equal(new Set(s.creators.map((c) => c.handle)).size, 120);
  assert.equal(new Set(s.creators.map((c) => c.name)).size, 119, "one planted duplicate");
  assert.ok(s.creators.every((c) => c.followers >= 5000 && c.followers <= 2_000_000 && c.recentPosts.length === 6));
  assert.deepEqual(s.clients.filter((c) => peakUnlocksPerHour(s, c.id) >= s.settings.flagPerHour).map((c) => c.company), ["Volt Cartel Electronics"]);
  assert.equal(new Set(s.unlocks.map((u) => u.clientId + u.creatorId)).size, s.unlocks.length);
  assert.ok(s.clients.every((c) => c.credits > 0));
  assert.ok(s.audit.every((e) => e.at <= NOW) && s.unlocks.every((u) => u.at <= NOW));
});
