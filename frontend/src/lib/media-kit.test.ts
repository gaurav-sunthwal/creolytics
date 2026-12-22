import assert from "node:assert/strict";
import { test } from "node:test";
import { kit } from "../app/creator-demo/sample.ts";
import { services, subtotal } from "./media-kit.ts";

test("every sample detail can be displayed by the kit catalogue", () => {
  assert.deepEqual(Object.keys(kit.values).sort(), kit.groups.map(g => g.key).sort());
  for (const g of kit.groups) {
    const fields = new Set(g.fields.map(f => f.key));
    const entries = kit.values[g.key];
    assert.ok(entries && entries.length > 0);
    for (const entry of entries) for (const key of Object.keys(entry)) {
      assert.ok(fields.has(key), g.key + "." + key);
    }
  }
});

test("the estimate charges only selected services, with packages and add-ons separate", () => {
  const items = services(kit);
  assert.equal(subtotal(items, {}), 0);
  assert.equal(subtotal(items, { 0: 1, 1: 1 }), 15000);
  assert.equal(subtotal(items, { 0: 1, 1: 3 }), 21000);
  const pack = items.findIndex(x => x.name === "Recipe launch");
  const extra = items.findIndex(x => x.name === "Raw files");
  assert.equal(subtotal(items, { [pack]: 1, [extra]: 1 }), 23000);
  assert.deepEqual(services({ ...kit, rates: {}, values: {}, groups: [] }), []);
});
