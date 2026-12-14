import assert from "node:assert/strict";
import { test } from "node:test";
import { mockProfile, parseHandle, toProfile, type InstagramData } from "./instagram.ts";

test("parseHandle accepts profiles only", () => {
  for (const ok of ["https://www.instagram.com/Priya.Cooks/", "instagram.com/priya.cooks?igsh=abc", " @priya.cooks "])
    assert.equal(parseHandle(ok), "priya.cooks");
  for (const bad of ["", "priya", "https://instagram.com/", "https://instagram.com/reel/Cx12/", "https://evil.com/instagram.com/x", "@bad handle"])
    assert.equal(parseHandle(bad), null, bad);
  assert.deepEqual(mockProfile("priya.cooks"), mockProfile("priya.cooks"));
});

test("toProfile averages the creator's own posts and never invents missing numbers", () => {
  const post = (p: Partial<InstagramData["latest_posts"][number]> = {}) => ({ owner: { id: "1" }, posted_at: "2026-12-10T08:00:00.000Z", is_pinned: false, like_count: 90, comment_count: 10, view_count: 1000, ...p });
  const data: InstagramData = {
    id: "1", username: "priya.cooks", full_name: "Priya", follower_count: 2000, post_count: 40, is_private: false,
    latest_posts: [
      post(),
      post({ view_count: 3000, posted_at: "2026-12-08T08:00:00.000Z" }),
      post({ view_count: null, like_count: 290 }), // a photo
      post({ like_count: null }), // likes hidden
      post({ is_pinned: true, like_count: 99_999 }),
      post({ owner: { id: "2" }, like_count: 99_999 }),
    ],
  };
  const p = toProfile(data)!;
  assert.equal(p.avgReelViews, 2000);
  assert.equal(p.engagementRate, 8.3);
  assert.deepEqual(p.recentPosts.map((x) => x.views), [3000, 1000]);
  assert.deepEqual([p.fakeFollowerPct, p.qualityScore, p.followerGrowth30d], [null, null, null]);

  const empty = toProfile({ ...data, full_name: null, latest_posts: [] })!;
  assert.deepEqual([empty.name, empty.avgReelViews, empty.engagementRate], ["priya.cooks", null, null]);
  assert.equal(toProfile({ ...data, is_private: true }), null);
});
