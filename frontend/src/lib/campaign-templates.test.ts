import assert from "node:assert/strict";
import { test } from "node:test";
import { dateIn, deadlines, findTemplates, nextDay, occasions, pieces, templates, unfilled } from "./campaign-templates.ts";

test("every template fits the form and leaves each blank only once", () => {
  for (const t of templates) {
    const text = `${t.title}\n${t.brief}`, blanks = unfilled(text);
    assert.ok(t.title.length <= 100 && t.brief.length >= 20 && t.brief.length <= 3000, t.name);
    assert.ok(blanks.length && new Set(blanks).size === blanks.length, t.name);
    assert.equal(t.pay === "commission", !!t.commission, t.name);
  }
});

test("only a template's own blanks stop a campaign", () => {
  assert.deepEqual(unfilled("Launch of [product name] [PR]"), ["[product name]"]);
  assert.deepEqual(unfilled("Launch of our kurta"), []);
});

test("dates roll over the year and keep two digits", () => {
  assert.equal(dateIn(14, new Date(2026, 11, 24, 23, 30)), "2027-01-07");
});

test("occasions skip a day too close to run and count deadlines back from it", () => {
  const now = new Date(2026, 11, 24);
  const list = occasions(now);
  assert.equal(list[0].name, "Republic Day");
  assert.equal(list.at(-1)!.name, "Christmas");
  assert.equal(nextDay(list.at(-1)!, now), "2027-12-25");
  assert.deepEqual(deadlines(list[0], now), { applyBy: "2027-01-12", goLive: "2027-01-21" });
  assert.deepEqual(deadlines(templates[0], now), { applyBy: "2027-01-07", goLive: "2027-01-21" });
  assert.ok(list.every((t) => t.on!.join() === [...t.on!].sort().join()));
});

test("search matches every word, and a brief splits back into the same text", () => {
  assert.deepEqual(findTemplates("rakhi GIFT").map((t) => t.name), ["Raksha Bandhan"]);
  assert.deepEqual(findTemplates("submarine"), []);
  const t = templates[0];
  assert.equal(pieces(t.brief).map((p) => p.part).join(""), t.brief);
  assert.equal(pieces(t.brief).filter((p) => p.blank).length, unfilled(t.brief).length);
});
