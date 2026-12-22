import assert from "node:assert/strict";
import test from "node:test";
import { stage, draftLink } from "./inbox.ts";

test("offers follow the side that must respond", () => {
  assert.equal(stage({ status: "offered", turn: "brand" }), "Your turn");
  assert.equal(stage({ status: "offered", turn: "creator" }), "Awaiting creator");
  assert.equal(stage({ status: "agreed", turn: "creator" }), "Accepted");
  assert.equal(stage({ status: "posted", turn: "brand" }), "Review post");
});

test("drafts have one recipient, a single-line subject and escaped text", () => {
  assert.equal(draftLink("a+b@example.org", "May\n&Bcc=abc", "A?\nB"),
    "mailto:a%2Bb@example.org?subject=May%20%26Bcc%3Dabc&body=A%3F%0AB");
  for (const address of ["a@example.org,b@example.org", "a@x?bcc=evil", "a@x\nCC:b@x", ""]) {
    assert.throws(() => draftLink(address, "Offer", "Hi"));
  }
});
