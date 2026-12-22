import assert from "node:assert/strict";
import { test } from "node:test";
import { checkLinks, due, nextStep, payments, slots } from "./work.ts";

const base = { price: 3000, paidAt: null, unread: false, turn: "creator" as const };

test("the Terminal 2 deal: accepted, so the creator posts next", () => {
  assert.deepEqual(nextStep({ ...base, status: "agreed" }), { who: "you", text: "Post, then send the link", action: "Submit post link" });
  assert.equal(nextStep({ ...base, status: "posted" }).who, "brand");
  assert.equal(nextStep({ ...base, status: "offered", turn: "brand" }).who, "brand");
  assert.equal(nextStep({ ...base, status: "done" }).action, "Record payment");
  assert.equal(nextStep({ ...base, status: "done", paidAt: 1 }).who, "nobody");
  assert.equal(nextStep({ ...base, status: "done", price: 0 }).who, "nobody"); // Barter: nothing to record.
});

test("deadlines count whole days", () => {
  const now = new Date("2026-12-22T15:00:00").getTime();
  assert.equal(due("2026-12-31", now)?.text, "Due in 9 days");
  assert.equal(due("2026-12-22", now)?.text, "Due today");
  assert.equal(due("2026-12-23", now)?.soon, true);
  assert.deepEqual(due("2026-12-20", now), { text: "2 days late", late: true, soon: true });
  assert.equal(due(null, now), null);
});

test("one row per piece of work", () => {
  assert.deepEqual(slots({ reel: 1 }, "instagram"), ["Reel"]);
  assert.deepEqual(slots({ reel: 1, story: 2 }, "instagram"), ["Reel", "Story 1", "Story 2"]);
  assert.deepEqual(slots({ reel: 1 }, "youtube"), ["Video"]);
});

test("links are checked for the channel and for repeats", () => {
  const ok = "https://www.instagram.com/reel/Cx12ab/";
  assert.deepEqual(checkLinks([ok, ""], "instagram"), [null, null]);
  assert.match(checkLinks(["instagram.com/reel/x"], "instagram")[0]!, /starting with https/);
  assert.match(checkLinks(["https://www.youtube.com/watch?v=dQw4w9WgXcQ"], "instagram")[0]!, /Instagram/);
  assert.deepEqual(checkLinks([ok, "https://instagram.com/reel/Cx12ab?igsh=1"], "instagram")[1], "This link is already in another row.");
  assert.equal(checkLinks(["https://youtu.be/dQw4w9WgXcQ"], "youtube")[0], null);
  assert.deepEqual(checkLinks(["https://www.youtube.com/watch?v=aaaaaaa1", "https://www.youtube.com/watch?v=bbbbbbb2"], "youtube"), [null, null]);
  assert.deepEqual(checkLinks(["https://www.instagram.com/reel/AbC123/", "https://www.instagram.com/reel/abc123/"], "instagram"), [null, null]); // Codes are case-sensitive.
});

test("payments add only paid deals that were agreed", () => {
  const p = payments([
    { status: "agreed", price: 3000, paidAt: null },
    { status: "done", price: 2000, paidAt: 5 },
    { status: "offered", price: 9000, paidAt: null },
    { status: "cancelled", price: 4000, paidAt: null },
  ]);
  assert.deepEqual(p, { agreed: 5000, received: 2000, open: 3000, deals: 2 });
});
