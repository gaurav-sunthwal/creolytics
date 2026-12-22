import assert from "node:assert/strict";
import { test } from "node:test";
import { linksFrom } from "./bulk-links.ts";

test("finds profile links in pasted lines and CSV cells, once each", () => {
  const csv = 'name,link\nAnanya,https://www.instagram.com/ananya.bakes/\nRiddhi,"https://youtube.com/@riddhi"\nAgain,instagram.com/ananya.bakes\nnote,hello world\n@solo.cook';
  assert.deepEqual(linksFrom(csv, "instagram"), [
    { platform: "instagram", url: "https://www.instagram.com/ananya.bakes/" },
    { platform: "youtube", url: "https://youtube.com/@riddhi" },
    { platform: "instagram", url: "@solo.cook" },
  ]);
  assert.deepEqual(linksFrom("@chef.k", "youtube"), [{ platform: "youtube", url: "@chef.k" }]);
  assert.deepEqual(linksFrom("no links here", "instagram"), []);
});
