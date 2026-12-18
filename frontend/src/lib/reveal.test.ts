import assert from "node:assert/strict";
import { test } from "node:test";
import { getRevealed, hide, reveal } from "./reveal.ts";

const value = (v: string) => async () => ({ value: v, manager: null });

test("showing one contact hides the last one", async () => {
  await reveal("a:email", value("a@mail.example"));
  assert.equal(getRevealed()?.value, "a@mail.example");
  const next = reveal("b:phone", value("9876543210"));
  assert.deepEqual(getRevealed(), { key: "b:phone" }); // Hidden before the next one arrives.
  await next;
  assert.equal(getRevealed()?.value, "9876543210");
  hide("a:email"); // A row that closes hides only its own.
  assert.equal(getRevealed()?.key, "b:phone");
  hide("b:phone");
  assert.equal(getRevealed(), null);
});

test("a slow answer never replaces a newer one", async () => {
  let finish = (_: { value: string; manager: null }) => {};
  const slow = reveal("slow", () => new Promise((r) => (finish = r)));
  await reveal("new", value("new@mail.example"));
  finish({ value: "slow@mail.example", manager: null });
  await slow;
  assert.equal(getRevealed()?.value, "new@mail.example");
});

test("a refused request leaves nothing on screen", async () => {
  await assert.rejects(reveal("a", () => Promise.reject(new Error("No"))));
  assert.equal(getRevealed(), null);
});
