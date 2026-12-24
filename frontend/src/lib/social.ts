import type { ClientCreator, CreatorPublicPage } from "../types/index.ts";
import { parseHandle } from "./instagram.ts";

export const PLATFORMS = {
  instagram: { label: "Instagram", url: "https://www.instagram.com/", followers: "Followers", posts: "Posts", example: "@natgeo" },
  youtube: { label: "YouTube", url: "https://www.youtube.com/@", followers: "Subscribers", posts: "Videos", example: "@sanjeevkapoorkhazana" },
  x: { label: "X", url: "https://x.com/", followers: "Followers", posts: "Posts", example: "@isro" },
  linkedin: { label: "LinkedIn", url: "https://www.linkedin.com/in/", followers: "Followers", posts: "Posts", example: "@satyanadella" },
} as const;
export type Platform = keyof typeof PLATFORMS;
export const isPlatform = (s: string): s is Platform => Object.hasOwn(PLATFORMS, s);

export type SocialPost = {
  url: string;
  text: string;
  kind: "Reel" | "Photo" | "Carousel" | "Video" | "Text";
  thumb: string | null;
  when: string;
  /** Exact time, when the site gives one. */
  at: string | null;
  pinned: boolean;
  /** False for pinned, old and shared posts. They would distort the averages. */
  counted: boolean;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  tags: string[];
  mentions: string[];
  /** Marked or worded as paid. Known only for creators in our database. */
  ad?: boolean;
};

/** Everything here was read from the public page. Null means the page did not show it. */
export type SocialProfile = {
  platform: Platform;
  handle: string;
  name: string;
  bio: string;
  avatar: string | null;
  verified: boolean;
  followers: number | null;
  following: number | null;
  posts: number | null;
  location: string | null;
  joined: string | null;
  links: { url: string; label: string }[];
  linked: { platform: Platform; handle: string }[];
  recent: SocialPost[];
};

const X_PAGES = ["home", "explore", "search", "i", "settings", "login", "signup", "hashtag", "intent", "share"];

export function cleanHandle(platform: Platform, input: string): string | null {
  const handle = input.trim().replace(/^@/, "").toLowerCase();
  if (platform === "instagram") return parseHandle(`@${handle}`);
  if (platform === "x") return /^[a-z0-9_]{1,15}$/.test(handle) && !X_PAGES.includes(handle) ? handle : null;
  if (platform === "linkedin") return /^[\p{L}\p{N}][\p{L}\p{N}-]{2,99}$/u.test(handle) ? handle : null;
  return /^[\p{L}\p{N}._·-]{3,30}$/u.test(handle) ? handle : null;
}

/** Reads a profile link from any supported site, or a bare handle on the chosen one. */
export function parseProfile(input: string, platform: Platform): { platform: Platform; handle: string } | null {
  const text = input.trim();
  const link = (site: Platform, handle: string | undefined) => {
    const clean = handle && cleanHandle(site, handle);
    return clean ? { platform: site, handle: clean } : null;
  };
  const host = "^(?:https?:\\/\\/)?(?:www\\.|m\\.|mobile\\.)?";
  const youtube = text.match(new RegExp(`${host}youtube\\.com\\/@([^/?#\\s]+)`, "i"));
  if (youtube) return link("youtube", decode(youtube[1]));
  const x = text.match(new RegExp(`${host}(?:x|twitter)\\.com\\/([^/?#\\s]+)`, "i"));
  if (x) return link("x", x[1]);
  // Only a member's /in/ page: company and school pages are not people.
  const linkedin = text.match(/^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^/?#\s]+)\/?(?:[?#].*)?$/i);
  if (linkedin) return link("linkedin", decode(linkedin[1]));
  if (/linkedin\.com/i.test(text)) return null;
  if (text.includes("/")) return link("instagram", parseHandle(text) ?? undefined);
  return link(platform, text);
}

export function decode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** "8.3M" to 8300000. */
export function parseCount(s: string | undefined): number | null {
  const m = s?.trim().match(/^([\d,]+(?:\.\d+)?)([KMB])?$/i);
  if (!m) return null;
  const unit = { K: 1e3, M: 1e6, B: 1e9 }[m[2]?.toUpperCase() ?? ""] ?? 1;
  return Math.round(Number(m[1].replace(/,/g, "")) * unit);
}

const unique = <T,>(list: T[]) => [...new Set(list)];
const plain = (markdown: string) => markdown.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\\([^\w\s]|_)/g, "$1").trim();
const tagsIn = (text: string) => unique([...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1]));
const mentionsIn = (text: string) => unique([...text.matchAll(/(?<![\w.])@([\w.]*\w)/g)].map((m) => m[1]));

/** Other accounts this creator links to from their own page, at most one per site. */
function linkedAccounts(own: Platform, text: string) {
  const urls = text.match(/(?:https?:\/\/)?(?:www\.)?(?:instagram|youtube|twitter|x|linkedin)\.com\/[^\s)"]+/gi) ?? [];
  const found = new Map<Platform, string>();
  for (const url of urls) {
    const hit = parseProfile(url, own);
    if (hit && hit.platform !== own && !found.has(hit.platform)) found.set(hit.platform, hit.handle);
  }
  return [...found].map(([platform, handle]) => ({ platform, handle }));
}

/** These addresses were typed by strangers, so only ordinary web links are kept. */
const webLinks = (urls: string[]) => unique(urls).flatMap((url) => {
  const label = url.match(/^https?:\/\/(?:www\.)?([^?#]+)/i)?.[1].replace(/\/$/, "");
  return label ? [{ url, label }] : [];
}).slice(0, 5);

/** The parts of context.dev's `instagram-profile` result shown on a profile page. */
export type InstagramPage = {
  id: string; username: string; full_name: string | null; biography: string | null; profile_pic_url: string | null;
  bio_links: { url: string }[]; follower_count: number | null; following_count: number | null; post_count: number | null;
  is_verified: boolean; is_private: boolean;
  latest_posts: {
    url: string; type: string; posted_at: string; caption: string | null; hashtags: string[]; mentions: string[]; owner: { id: string };
    like_count: number | null; comment_count: number | null; view_count: number | null; thumbnail_url: string | null; is_pinned: boolean;
  }[];
};

export function fromInstagram(d: InstagramPage): SocialProfile {
  const links = d.bio_links.map((l) => l.url);
  return {
    platform: "instagram", handle: d.username, name: d.full_name || d.username, bio: d.biography ?? "", avatar: d.profile_pic_url, verified: d.is_verified,
    followers: d.follower_count, following: d.following_count, posts: d.post_count, location: null, joined: null,
    links: webLinks(links), linked: linkedAccounts("instagram", `${d.biography ?? ""} ${links.join(" ")}`),
    recent: d.latest_posts.map((p) => ({
      url: p.url, text: p.caption ?? "", kind: p.type === "reel" ? "Reel" as const : p.type === "carousel" ? "Carousel" as const : p.type === "video" ? "Video" as const : "Photo" as const,
      thumb: p.thumbnail_url, at: p.posted_at, pinned: p.is_pinned, counted: !p.is_pinned && p.owner.id === d.id,
      when: new Date(p.posted_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }),
      views: p.view_count, likes: p.like_count, comments: p.comment_count, shares: null, tags: p.hashtags, mentions: p.mentions,
    })),
  };
}

const KINDS: Record<string, SocialPost["kind"]> = { reels: "Reel", static: "Photo", carousels: "Carousel" };

/** An unlocked creator from our database in the same shape as a look-up, so both show the same way. */
export function fromRecord(c: ClientCreator, page: CreatorPublicPage): SocialProfile {
  const platform = c.platform === "youtube" ? "youtube" : "instagram";
  return {
    platform, handle: c.handle.replace(/^@/, ""), name: c.name, bio: page.bio, avatar: c.avatar ?? null, verified: false,
    followers: c.followers, following: c.analysis?.facts.follows ?? null, posts: c.posts, location: null, joined: null,
    links: webLinks(page.bio.match(/https?:\/\/[^\s)]+/g) ?? []), linked: linkedAccounts(platform, page.bio),
    recent: page.posts.map((p) => ({
      url: p.url, text: p.text, kind: platform === "youtube" ? "Video" : KINDS[p.kind] ?? "Video", thumb: p.thumb, at: p.at, pinned: false, counted: true,
      when: new Date(p.at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }),
      views: p.views, likes: p.likes, comments: p.comments, shares: null, tags: tagsIn(p.text), mentions: mentionsIn(p.text), ad: p.ad,
    })),
  };
}

const DAYS = { second: 0, minute: 0, hour: 1 / 24, day: 1, week: 7, month: 30, year: 365 };
const ageInDays = (ago: string) => {
  const m = ago.match(/(\d+) (second|minute|hour|day|week|month|year)s? ago/);
  return m ? Number(m[1]) * DAYS[m[2] as "day"] : Infinity;
};

/** context.dev turns a channel into Markdown with a fixed header and a list of videos. Null when that shape is missing. */
export function fromYouTube(md: string, handle: string): SocialProfile | null {
  const field = (name: string) => md.match(new RegExp(`^\\*\\*${name}\\*\\*: (.+)$`, "m"))?.[1];
  const name = md.match(/^# (.+)$/m)?.[1].trim();
  if (!name || !field("Channel")) return null;
  const bio = (md.split("## Description")[1]?.split("\n## Videos")[0] ?? "").trim();
  const videos = [...md.matchAll(/^- \[(.+)\]\((https:\/\/www\.youtube\.com\/(?:watch\?v=|shorts\/)([\w-]+)[^)]*)\) \((?:(.*), )?([\d.,]+[KMB]?) views?, (.+? ago)\)$/gm)]
    // Channels can feature other people's videos on their page.
    .filter((m) => !m[4] || m[4].includes(name))
    .map((m) => ({ age: ageInDays(m[6]), url: m[2], id: m[3], title: plain(m[1]), views: parseCount(m[5]), when: m[6] }));
  return {
    platform: "youtube", handle: field("Handle")?.replace(/^@/, "") ?? handle, name, bio, avatar: md.match(/^!\[[^\]]*\]\((https:\/\/yt3[^)]+)\)/m)?.[1] ?? null, verified: false,
    followers: parseCount(field("Subscribers")), following: null, posts: parseCount(field("Videos")), location: null, joined: null,
    links: webLinks(bio.match(/https?:\/\/[^\s)]+/g) ?? []), linked: linkedAccounts("youtube", bio),
    recent: [...new Map(videos.map((v) => [v.id, v])).values()].sort((a, b) => a.age - b.age).slice(0, 12).map((v) => ({
      url: v.url, text: v.title, kind: "Video", thumb: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, when: v.when, at: null, pinned: false, counted: v.age < 365,
      views: v.views, likes: null, comments: null, shares: null, tags: tagsIn(v.title), mentions: mentionsIn(v.title),
    })),
  };
}

// shortcut: X has no documented parser, so this reads the page text. If X changes its page, it returns null and the visitor sees "couldn't read", so watch for that.
export function fromX(md: string, handle: string): SocialProfile | null {
  const [head, feed = ""] = md.split(/^## .+[’']s posts$/m);
  const name = head.match(/^# (.+)$/m)?.[1].trim();
  const followers = head.match(/\[([\d.,]+[KMB]?) Followers?\]/i)?.[1];
  if (!name || !followers) return null;
  const about = head.slice(head.indexOf(`# ${name}`)).split("\n").map((l) => l.trim()).filter(Boolean).slice(1);
  const own = about[0]?.startsWith("@") ? about[0].slice(1) : handle;
  const lines = about.slice(1, about.findIndex((l) => l.startsWith("[Joined")));
  const site = lines.find((l) => /^\[[^\]]+\]\(https:\/\/t\.co\//.test(l));
  const words = lines.filter((l) => l !== site);
  const posts = feed.split("\n## ")[0].split(/^- /m).slice(1).flatMap((block): SocialPost[] => {
    const status = block.match(/\[([^\]]+)\]\((https:\/\/x\.com\/([^/]+)\/status\/\d+)\)/);
    if (!status || status[3].toLowerCase() !== own.toLowerCase()) return [];
    const rest = block.slice(block.indexOf(status[0]) + status[0].length).split("\n").map((l) => l.trim()).filter(Boolean);
    const counts: number[] = [];
    while (rest.length && counts.length < 4 && parseCount(rest.at(-1)) !== null) counts.unshift(parseCount(rest.pop())!);
    const media = rest.findIndex((l) => /^!\[|^\[View media\]|^\d+:\d\d$/.test(l));
    const text = plain(rest.slice(0, media < 0 ? undefined : media).join(" ")).replace(/\s*Show more$/, "…");
    const thumb = block.match(/!\[(Image|Video thumbnail)\]\((https:\/\/pbs\.twimg\.com\/[^)]+)\)/);
    const pinned = block.trimStart().startsWith("Pinned");
    // X leaves a zero out, so with fewer than four numbers there is no telling which one is missing.
    const [comments, shares, likes, views] = counts.length === 4 ? counts : [null, null, null, null];
    return [{
      url: status[2], text, kind: rest.some((l) => /^\d+:\d\d$/.test(l)) || thumb?.[1] === "Video thumbnail" ? "Video" : thumb ? "Photo" : "Text", thumb: thumb?.[2] ?? null,
      when: /^\d+[smhd]$/.test(status[1]) ? `${status[1]} ago` : status[1], at: null, pinned, counted: !pinned && !/, \d{4}$/.test(status[1]),
      views, likes, comments, shares, tags: tagsIn(text), mentions: mentionsIn(text),
    }];
  });
  return {
    platform: "x", handle: own, name, bio: plain(words[0] ?? ""), avatar: head.match(/https:\/\/pbs\.twimg\.com\/profile_images\/[^)\s]+/)?.[0] ?? null, verified: false,
    followers: parseCount(followers), following: parseCount(head.match(/\[([\d.,]+[KMB]?) Following\]/i)?.[1]), posts: parseCount(head.match(/^([\d.,]+[KMB]?) posts?$/m)?.[1]),
    location: words.length > 1 ? plain(words.at(-1)!) : null, joined: head.match(/\[Joined ([^\]]+)\]/)?.[1] ?? null,
    links: site ? [{ url: site.match(/\((.+)\)/)![1], label: plain(site) }] : [], linked: linkedAccounts("x", lines.map(plain).join(" ")), recent: posts,
  };
}

/** context.dev turns a public LinkedIn profile into Markdown. Null when that shape is missing, as on LinkedIn's sign-in wall. */
// shortcut: like fromX, this reads the page text. If LinkedIn changes its page, the visitor sees "couldn't read", so watch for that.
export function fromLinkedIn(md: string, handle: string, picture?: string): SocialProfile | null {
  const start = md.search(/^# /m);
  if (start < 0) return null;
  const top = md.slice(start).split(/^## (?:About|Activity|Experience)$/m)[0];
  const name = top.match(/^# (.+)$/m)![1].trim();
  const section = (title: string) => md.split(new RegExp(`^## ${title}$`, "m"))[1]?.split(/^## /m)[0] ?? "";
  const bio = plain(section("About")).replace(/\s*see more$/i, "");
  const site = top.match(/\(https:\/\/www\.linkedin\.com\/redir\/redirect\?url=([^&)]+)[^)]*topcard-website\)/)?.[1];
  const posts = section("Activity").split(/^- \[/m).slice(1).flatMap((block): SocialPost[] => {
    // Only their own posts. Reposts and likes are other people's work.
    const own = block.match(/\[[^\]]+ (?:shared|posted) this\]\((https:\/\/www\.linkedin\.com\/posts\/[^)]+)\)/);
    if (!own) return [];
    const text = plain(block.slice(block.indexOf(own[0]) + own[0].length).split("\n").map((l) => l.trim()).find(Boolean) ?? "");
    const age = block.match(/^ ?(\d+(?:h|d|w|mo|y))$/m)?.[1];
    // LinkedIn leaves a count out when it is zero.
    const likes = parseCount(block.match(/\[([\d,]+)\]\([^)]*social-actions-reactions\)/)?.[1]) ?? 0;
    const comments = parseCount(block.match(/\[([\d,]+) Comments?\]\([^)]*social-actions-comments\)/)?.[1]) ?? 0;
    return [{
      url: own[1], text, kind: "Text", thumb: null, when: age ? `${age} ago` : "", at: null, pinned: false, counted: !age?.endsWith("y"),
      views: null, likes, comments, shares: null, tags: tagsIn(text), mentions: mentionsIn(text),
    }];
  });
  return {
    platform: "linkedin", handle, name, bio, avatar: picture?.includes("profile-displayphoto") ? picture : null, verified: false,
    followers: parseCount(top.match(/^([\d.,]+[KMB]?) followers?\b/im)?.[1]), following: null, posts: null,
    location: top.match(/^### (.+?)(?: Contact Info)?$/m)?.[1].trim() ?? null, joined: null,
    links: site ? webLinks([decode(site)]) : [], linked: linkedAccounts("linkedin", bio), recent: [...new Map(posts.map((x) => [x.url, x])).values()],
  };
}

const average = (n: (number | null)[]) => {
  const known = n.filter((x) => x !== null);
  return known.length ? known.reduce((sum, x) => sum + x, 0) / known.length : null;
};

/** What the recent posts add up to. Every number comes from the posts on the page. */
export function summarise(p: SocialProfile) {
  const pool = p.recent.filter((x) => x.counted);
  const seen = pool.filter((x) => x.views !== null);
  const views = average(seen.map((x) => x.views));
  const actions = average(pool.map((x) => (x.likes === null || x.comments === null ? null : x.likes + x.comments + (x.shares ?? 0))));
  // YouTube's channel page shows views only, so there the rate is views per subscriber.
  const top = p.platform === "youtube" ? views : actions;
  const kinds = unique(pool.map((x) => x.kind)).map((kind) => {
    const list = pool.filter((x) => x.kind === kind);
    return { kind, count: list.length, likes: average(list.map((x) => x.likes)) };
  }).sort((a, b) => b.count - a.count);
  const rated = kinds.filter((k) => k.count > 1 && k.likes !== null).sort((a, b) => b.likes! - a.likes!);
  const times = pool.flatMap((x) => (x.at ? [Date.parse(x.at)] : [])).sort((a, b) => a - b);
  const common = (list: string[]) => [...list.reduce((m, x) => m.set(x.toLowerCase(), (m.get(x.toLowerCase()) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const score = (x: SocialPost) => x.views ?? x.likes ?? 0;
  return {
    counted: pool.length,
    /** How many posts the average views come from. On Instagram only reels have views. */
    viewed: seen.length,
    views: views === null ? null : Math.round(views),
    likes: average(pool.map((x) => x.likes)),
    comments: average(pool.map((x) => x.comments)),
    rate: top === null || !p.followers ? null : (top / p.followers) * 100,
    kinds,
    bestKind: rated.length > 1 ? rated[0].kind : null,
    /** Average days between posts. */
    gap: times.length > 2 ? (times.at(-1)! - times[0]) / 864e5 / (times.length - 1) : null,
    tags: common(p.recent.flatMap((x) => x.tags)),
    mentions: common(p.recent.flatMap((x) => x.mentions)).filter(([m]) => m !== p.handle.toLowerCase()),
    best: [...pool].sort((a, b) => score(b) - score(a))[0] ?? null,
  };
}

export type Account = { platform: Platform; handle: string; name: string; followers: string | null; private: boolean; /** Their job and city, from LinkedIn. */ about?: string };
type WebResult = { url: string; title: string | null; description: string | null; entities?: { role?: { title?: string | null } | null; location?: { city?: string | null } | null }[] };

/** The accounts among web search results, one row each. Descriptions are not passed on, because many contain an email or phone number. */
export function accountsFrom(platform: Platform, results: WebResult[]): Account[] {
  const found = new Map<string, Account>();
  for (const { url, title, description, entities } of results) {
    const profile = parseProfile(url, platform);
    if (profile?.platform !== platform || found.has(profile.handle)) continue;
    // Instagram's topic pages, such as /popular/fitness, look like a handle in the address.
    // A long title is cut short, so the description counts too.
    if (platform === "instagram" && !`${title} ${description}`.toLowerCase().includes(`@${profile.handle}`)) continue;
    const about = [entities?.[0]?.role?.title, entities?.[0]?.location?.city].filter(Boolean).join(" / ");
    found.set(profile.handle, {
      ...profile, ...(about && { about }),
      name: title?.split(/ \(@| [•|/-] | on X: /)[0].trim() || `@${profile.handle}`,
      followers: description?.match(/([\d.,]*\d[KMB]?)\+? (?:followers|subscribers)/i)?.[1] ?? null,
      private: /profile is private/i.test(description ?? ""),
    });
  }
  return [...found.values()];
}
