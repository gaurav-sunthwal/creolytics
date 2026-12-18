import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHandle } from "./instagram.ts";

test("parseHandle accepts profiles only", () => {
  for (const ok of ["https://www.instagram.com/Priya.Cooks/", "instagram.com/priya.cooks?igsh=abc", " @priya.cooks "])
    assert.equal(parseHandle(ok), "priya.cooks");
  for (const bad of ["", "priya", "https://instagram.com/", "https://instagram.com/reel/Cx12/", "https://evil.com/instagram.com/x", "@bad handle"])
    assert.equal(parseHandle(bad), null, bad);
});
