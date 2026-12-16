import assert from "node:assert/strict";
import { test } from "node:test";
import { budget, price, readPrice, standing, toPost } from "./deals.ts";

test("what to post reads as words", () => {
  assert.equal(toPost({ reel: 1 }), "1 reel");
  assert.equal(toPost({ reel: 2, story: 1 }), "2 reels and 1 story");
  assert.equal(toPost({ reel: 1, story: 3, post: 1 }), "1 reel, 3 stories and 1 photo post");
});

test("budget", () => {
  assert.equal(budget({ pay: "barter", commission: null, budgetMin: null, budgetMax: null }), "Free product");
  assert.equal(budget({ pay: "paid", commission: null, budgetMin: null, budgetMax: 30000 }), "Up to ₹30,000");
  assert.equal(budget({ pay: "paid", commission: null, budgetMin: 10000, budgetMax: 125000 }), "₹10,000 to ₹1,25,000");
  const share = { pay: "commission", commission: 10, budgetMin: null, budgetMax: null } as const;
  assert.equal(budget(share), "10% of sales");
  assert.equal(price({ price: 0, campaign: share }), "10% of sales");
  assert.equal(price({ price: 4500, campaign: share }), "₹4,500");
});

test("each side sees whose turn it is", () => {
  const d = { status: "offered", turn: "creator", paidAt: null, price: 100 } as const;
  assert.equal(standing(d, "creator").tone, "warn");
  assert.equal(standing(d, "brand").label, "Waiting for the creator");
  assert.equal(standing({ ...d, status: "done", price: 0 }, "creator").label, "Done"); // Nothing to pay for a free product.
});

test("prices people type", () => {
  assert.equal(readPrice("₹1,25,000"), 125000);
  for (const bad of ["", "25k", "0", "-5"]) assert.throws(() => readPrice(bad));
});
