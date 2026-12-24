import assert from "node:assert/strict";
import { test } from "node:test";
import { accountsFrom, fromInstagram, fromLinkedIn, fromX, fromYouTube, parseCount, parseProfile, summarise, type InstagramPage } from "./social.ts";

test("parseProfile reads links from each site and bare handles", () => {
  const is = (input: string, platform: string, handle: string) => assert.deepEqual(parseProfile(input, "instagram"), { platform, handle }, input);
  is("@Priya.Cooks", "instagram", "priya.cooks");
  is("priya.cooks", "instagram", "priya.cooks");
  is("https://www.instagram.com/priya.cooks/?hl=en", "instagram", "priya.cooks");
  is("https://www.youtube.com/@BeerBiceps/videos", "youtube", "beerbiceps");
  is("twitter.com/ISRO", "x", "isro");
  is("https://x.com/isro/status/1", "x", "isro");
  assert.deepEqual(parseProfile("@isro", "x"), { platform: "x", handle: "isro" });
  for (const bad of ["", "two words", "https://evil.com/x.com/isro", "https://instagram.com/reel/Cx12/", "https://x.com/home", "https://youtube.com/watch?v=1", "../admin"])
    assert.equal(parseProfile(bad, "instagram"), null, bad);
  assert.equal(parseProfile("name.with.dots", "x"), null);
});

test("LinkedIn links read only member pages", () => {
  for (const input of ["https://www.linkedin.com/in/sample-creator/?ref=test", "in.linkedin.com/in/Sample-Creator"])
    assert.deepEqual(parseProfile(input, "instagram"), { platform: "linkedin", handle: "sample-creator" }, input);
  assert.deepEqual(parseProfile("@sample-creator", "linkedin"), { platform: "linkedin", handle: "sample-creator" });
  for (const input of ["linkedin.com/company/example", "linkedin.com/in/%2Ffoo", "linkedin.com/in/../", "linkedin.com/in/a/posts", "linkedin.com.example/in/abc"])
    assert.equal(parseProfile(input, "instagram"), null, input);
});

test("LinkedIn profile page", () => {
  const post = (head: string, own: string, age: string, text: string, counts: string) =>
    `- [${head}](https://www.linkedin.com/in/sample-creator)\n\n ### Sample Creator\n\n ${age}\n\n [Sample Creator ${own}](https://www.linkedin.com/posts/${text.length}-activity-1)\n\n ${text}\n\n ${counts}\n\n [Comment](https://www.linkedin.com/signup/cold-join?trk=public_profile__posts_comment-cta)\n`;
  const counts = (r: string, c?: string) => `[${r}](https://x?trk=public_profile__posts_social-actions-reactions)${c ? ` [${c} Comments](https://x?trk=public_profile__posts_social-actions-comments)` : ""}`;
  const md = `[Sign in](https://www.linkedin.com/login)\n\n# Sample Creator\n\n## Sign in to view Sample’s full profile\n\n## Food writer at Example\n\n### Pune, Maharashtra, India Contact Info\n\n1,204 followers 500+ connections\n\n [Company Website](https://www.linkedin.com/redir/redirect?url=https%3A%2F%2Fexample%2Ecom%2F&urlhash=k7&trk=public_profile_topcard-website)\n\n## About\n\nI write about food. Also on instagram.com/samplecreator\n\nsee more\n\n## Activity\n\n### 1,204 followers\n\n${[
    post("Sample Creator", "shared this", "1d", "Dinner with @friend #food", counts("1,000", "20")),
    post("Sample Creator reposted this", "reposted this", "2d", "Someone else's post", counts("9,999", "999")),
    post("Sample Creator liked this", "liked this", "2d", "Liked post", counts("9,999")),
    post("Sample Creator", "posted this", "1w", "Quiet one", counts("40")),
    post("Sample Creator", "posted this", "2y", "Old post", counts("5,000", "500")),
  ].join("\n")}\n## Experience\n\n- ### Writer\n`;
  const p = fromLinkedIn(md, "sample-creator", "https://media.licdn.com/dms/image/profile-displayphoto-shrink_200_200/1")!;
  assert.equal(p.name, "Sample Creator");
  assert.equal(p.location, "Pune, Maharashtra, India");
  assert.equal(p.followers, 1204);
  assert.equal(p.bio, "I write about food. Also on instagram.com/samplecreator");
  assert.deepEqual(p.links, [{ url: "https://example.com/", label: "example.com" }]);
  assert.deepEqual(p.linked, [{ platform: "instagram", handle: "samplecreator" }]);
  assert.ok(p.avatar);
  assert.deepEqual(p.recent.map((x) => [x.text, x.likes, x.comments, x.when, x.counted]), [
    ["Dinner with @friend #food", 1000, 20, "1d ago", true], ["Quiet one", 40, 0, "1w ago", true], ["Old post", 5000, 500, "2y ago", false],
  ]);
  const s = summarise(p);
  assert.equal(s.likes, 520);
  assert.deepEqual(s.mentions, [["friend", 1]]);
  assert.equal(fromLinkedIn("Sign in to see this page", "sample-creator"), null);
  assert.equal(fromLinkedIn(md, "sample-creator", "https://static.licdn.com/ghost-person.png")!.avatar, null);
});

test("parseCount", () => {
  assert.deepEqual(["8.3M", "1.8K", "1,204", "28B", "0", "", "Pinned", undefined].map(parseCount), [8_300_000, 1800, 1204, 28e9, 0, null, null, null]);
});

test("Instagram averages leave out pinned and shared posts", () => {
  const post = (p: object = {}) => ({ url: "u", type: "image", posted_at: "2026-12-10T08:00:00.000Z", caption: "Hi", hashtags: ["Food"], mentions: ["brand"], owner: { id: "1" }, like_count: 90, comment_count: 10, view_count: null, thumbnail_url: null, is_pinned: false, ...p });
  const data = {
    id: "1", username: "priya", full_name: null, biography: "More on youtube.com/@priyacooks", profile_pic_url: null, bio_links: [{ url: "https://x.com/priya" }, { url: "javascript:alert(1)" }], follower_count: 2000, following_count: 5, post_count: 40, is_verified: true, is_private: false,
    latest_posts: [post(), post({ type: "reel", view_count: 4000, posted_at: "2026-12-12T08:00:00.000Z" }), post({ posted_at: "2026-12-14T08:00:00.000Z" }), post({ is_pinned: true, like_count: 1e6 }), post({ owner: { id: "2" }, like_count: 1e6 })],
  } as InstagramPage;
  const p = fromInstagram(data);
  const s = summarise(p);
  assert.equal(p.name, "priya");
  assert.deepEqual(p.links, [{ url: "https://x.com/priya", label: "x.com/priya" }]);
  assert.deepEqual(p.linked, [{ platform: "youtube", handle: "priyacooks" }, { platform: "x", handle: "priya" }]);
  assert.deepEqual([s.counted, s.viewed, s.rate, s.views, s.gap], [3, 1, 5, 4000, 2]);
  assert.deepEqual(s.mentions, [["brand", 5]]);
  assert.equal(summarise({ ...p, followers: 0, recent: [] }).rate, null);
});

test("YouTube channel page", () => {
  const md = `![Asha](https://yt3.googleusercontent.com/a=s900)\n\n# Asha\n\n**Handle**: @asha\n**Subscribers**: 10K\n**Videos**: 120\n**Channel**: https://www.youtube.com/channel/UC1\n\n## Description\n\nRecipes\nhttps://www.instagram.com/asha\n\n## Videos\n
- [Old (hit) [HD]](https://www.youtube.com/watch?v=old) (Asha, 1M views, 5 years ago)
- [New | one](https://www.youtube.com/watch?v=new) (Asha and Ravi, 2K views, 2 days ago)
- [Plain](https://www.youtube.com/watch?v=two) (4K views, 3 weeks ago)
- [Not hers](https://www.youtube.com/watch?v=oth) (Someone, 9M views, 1 day ago)
`;
  const p = fromYouTube(md, "asha")!;
  assert.deepEqual(p.recent.map((v) => v.text), ["New | one", "Plain", "Old (hit) [HD]"]);
  assert.deepEqual([p.followers, p.posts, p.avatar, p.bio.startsWith("Recipes")], [10_000, 120, "https://yt3.googleusercontent.com/a=s900", true]);
  assert.deepEqual(p.linked, [{ platform: "instagram", handle: "asha" }]);
  assert.deepEqual([summarise(p).views, summarise(p).rate], [3000, 30]);
  assert.equal(fromYouTube("# Before you continue to YouTube", "asha"), null);
});

test("X profile page", () => {
  const post = (label: string, body: string, who = "Isro", pre = "") => `- ${pre}[@${who}](https://x.com/${who})\n\n [${label}](https://x.com/${who}/status/9)\n\n ${body}\n\n`;
  const md = `ISRO\n\n9.1K posts\n\n[![a](https://pbs.twimg.com/profile_images/1/a_400x400.jpg)](https://x.com/Isro/photo)\n\n# ISRO\n\n@Isro\n\nSpace for [@India](https://x.com/India)\n\nGovernment\n\nBengaluru\n\n[isro.gov.in](https://t.co/a)\n\n[Joined May 2013](https://x.com/Isro/about)\n\n[3 Following](https://x.com/a) [1M Followers](https://x.com/b)\n\n## ISRO’s posts\n\n`
    + post("Jul 13, 2020", "Old\n\n 1K\n\n 11K\n\n 73K", "Isro", "Pinned\n\n ")
    + post("Dec 11", "Launch day 2026 #PSLV\n\n ![Image](https://pbs.twimg.com/media/A?format=jpg&name=large)\n\n 10\n\n 20\n\n 970\n\n 40K")
    + post("4h", "Only\\_three numbers\n\n 1\n\n 2\n\n 3")
    + post("1h", "Shared\n\n 1\n\n 2\n\n 3\n\n 4", "Other")
    + "## Log in or sign up for X\n\n- not a post";
  const p = fromX(md, "isro")!;
  assert.deepEqual([p.name, p.handle, p.bio, p.location, p.joined, p.links[0].label, p.followers, p.posts], ["ISRO", "Isro", "Space for @India", "Bengaluru", "May 2013", "isro.gov.in", 1_000_000, 9100]);
  assert.deepEqual(p.recent.map((x) => [x.text, x.kind, x.when, x.counted, x.likes]), [["Old", "Text", "Jul 13, 2020", false, null], ["Launch day 2026 #PSLV", "Photo", "Dec 11", true, 970], ["Only_three numbers", "Text", "4h ago", true, null]]);
  assert.equal(summarise(p).rate, 0.1);
  assert.equal(fromX("Something went wrong. Try reloading.", "isro"), null);
});

test("accountsFrom keeps one row per account and never passes on contact details", () => {
  const ig = "https://www.instagram.com/";
  assert.deepEqual(accountsFrom("instagram", [
    { url: `${ig}asha/`, title: "Asha Rao (@asha) • Instagram photos and videos", description: "3,264 Followers, 1,457 Following - Email asha@example.org" },
    { url: `${ig}asha/reels/`, title: "Asha Rao (@asha) - Instagram", description: "3,264 Followers" },
    { url: `${ig}asha.k/`, title: "Asha K (@asha.k) • Instagram", description: "Follow asha.k in the app. 5.5K+ followers · 154 following." },
    { url: `${ig}asha_/`, title: "Asha (@asha_) • Instagram", description: "This profile is private" },
    { url: `${ig}p/ABC/`, title: "A post (@asha)", description: null },
    { url: `${ig}long.name/`, title: "Long | Fitness | Bangalore ...", description: "310K Followers, 12 Following - Long | Fitness | Bangalore (@long.name) on Instagram" },
    { url: `${ig}popular/asha/`, title: "Asha videos", description: null },
  ]), [
    { platform: "instagram", handle: "asha", name: "Asha Rao", followers: "3,264", private: false },
    { platform: "instagram", handle: "asha.k", name: "Asha K", followers: "5.5K", private: false },
    { platform: "instagram", handle: "asha_", name: "Asha", followers: null, private: true },
    { platform: "instagram", handle: "long.name", name: "Long", followers: "310K", private: false },
  ]);
  assert.deepEqual(accountsFrom("linkedin", [{ url: "https://in.linkedin.com/in/asha-rao", title: "Asha Rao - Chef | LinkedIn", description: null }]).map((a) => [a.handle, a.name]), [["asha-rao", "Asha Rao"]]);
  assert.equal(accountsFrom("linkedin", [{ url: "https://linkedin.com/in/asha", title: "Asha", description: null, entities: [{ role: { title: "Content Creator" }, location: { city: "Pune" } }] }])[0].about, "Content Creator / Pune");
});
