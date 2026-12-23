import assert from "node:assert/strict";
import { test } from "node:test";
import { costPerThousand, tableSamples } from "../samples.ts";
import { matches, pick } from "./brief.ts";

// The homepage copy states these facts in words. Changing a sample must not make it untrue.
test("homepage story matches the sample figures", () => {
  assert.equal(tableSamples.length, 8);
  assert.equal(matches.length, 5);
  const byFollowers = (list: typeof matches) => [...list].sort((a, b) => b.followers - a.followers);
  assert.equal(byFollowers(tableSamples)[0].id, "nitara");
  assert.equal(pick.id, "jai");
  assert.equal(byFollowers(matches).at(-1)!.id, "jai", "smallest following of the five");
  assert.equal(byFollowers(matches)[0].id, "aarohi");
  assert.equal(matches.at(-1)!.id, "aarohi", "most followers, highest cost per 1,000 views");
  assert.ok(costPerThousand(pick) < costPerThousand(matches[1]));
});
