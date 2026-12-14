import type { Profile, SampleProfile } from "../types/index.ts";

const NOT_PROFILES = ["p", "reel", "reels", "explore", "stories", "accounts", "direct", "tv"];

/** Accepts a profile URL or a bare @handle. Returns null for anything else, including post and reel links. */
export function parseHandle(input: string): string | null {
  const text = input.trim();
  const path = text.match(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#]+)/i)?.[1] ?? text.match(/^@(.+)$/)?.[1];
  const handle = path?.toLowerCase();
  if (!handle || NOT_PROFILES.includes(handle)) return null;
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
}

/** Seeded random numbers from 0 to 1. The same text always gives the same sequence. */
export function random(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One number out of 100 from reach, engagement and how many followers look real. */
export function qualityScore(reach: number, engagementRate: number, fakeFollowerPct: number) {
  const score = 57 + Math.min(reach, 0.9) * 24 + Math.min(engagementRate, 8) * 4 - fakeFollowerPct * 0.95;
  return Math.max(12, Math.min(98, Math.round(score)));
}

/** Invented numbers for the demo data and free tools. The same handle always gives the same numbers. */
export function profileStats(handle: string): Omit<SampleProfile, "name"> {
  const r = random(handle);
  const round = (n: number) => Math.max(1, Math.round(n / 100)) * 100;
  const followers = round(5_000 * 400 ** (r() ** 1.35));
  const weak = r() < 0.16;
  const fakeFollowerPct = +(weak ? 22 + r() * 22 : 3 + r() * 13).toFixed(1);
  const reach = weak ? 0.08 + r() * 0.14 : 0.24 + r() * 0.55;
  const engagementRate = +(weak ? 0.7 + r() * 1.1 : 2.2 + r() * 5 * (followers > 500_000 ? 0.55 : 1)).toFixed(1);
  const avgReelViews = round(followers * reach);
  return {
    followers,
    posts: 90 + Math.round(r() * 1100),
    avgReelViews,
    engagementRate,
    fakeFollowerPct,
    qualityScore: qualityScore(reach, engagementRate, fakeFollowerPct),
    followerGrowth30d: +(weak ? -2 + r() * 3 : r() < 0.28 ? 8 + r() * 14 : 0.4 + r() * 5).toFixed(1),
    recentPosts: ["6 weeks ago", "5 weeks ago", "4 weeks ago", "3 weeks ago", "2 weeks ago", "Last week"].map((label) => {
      const views = round(avgReelViews * (0.62 + r() * 0.8));
      return { label, views, likes: Math.round(views * (0.05 + r() * 0.06)), comments: Math.round(views * (0.002 + r() * 0.004)) };
    }),
  };
}

export function mockProfile(handle: string): SampleProfile {
  const name = handle.split(/[._\d]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  return { name: name || handle, ...profileStats(handle) };
}

/** The parts of context.dev's `instagram-profile` result that we use. */
export type InstagramData = {
  id: string;
  username: string;
  full_name: string | null;
  follower_count: number | null;
  post_count: number | null;
  is_private: boolean;
  latest_posts: {
    owner: { id: string };
    posted_at: string;
    is_pinned: boolean;
    like_count: number | null;
    comment_count: number | null;
    view_count: number | null;
  }[];
};

const mean = (n: number[]) => (n.length ? n.reduce((sum, x) => sum + x, 0) / n.length : null);

/** Null when the account is private or its public counts are missing. */
export function toProfile(d: InstagramData): Profile | null {
  if (d.is_private || d.follower_count === null || d.post_count === null) return null;
  const followers = d.follower_count;
  // Pinned posts are old hits, and posts owned by a collaborator reach someone else's followers. Both would inflate the averages.
  const posts = d.latest_posts
    .filter((p) => !p.is_pinned && p.owner.id === d.id)
    .flatMap((p) => (p.like_count === null || p.comment_count === null ? [] : [{ at: p.posted_at, likes: p.like_count, comments: p.comment_count, views: p.view_count }]));
  const reels = posts.flatMap((p) => (p.views === null ? [] : [{ ...p, views: p.views }]));
  const interactions = mean(posts.map((p) => p.likes + p.comments));
  const views = mean(reels.map((p) => p.views));
  return {
    name: d.full_name || d.username,
    followers,
    posts: d.post_count,
    avgReelViews: views === null ? null : Math.round(views),
    engagementRate: interactions === null || !followers ? null : +((interactions / followers) * 100).toFixed(1),
    fakeFollowerPct: null,
    qualityScore: null,
    followerGrowth30d: null,
    recentPosts: reels
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(-6)
      .map(({ at, views, likes, comments }) => ({ label: new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }), views, likes, comments })),
  };
}

/** Daily follower counts for the last 30 days, ending on today's number. */
export function growthSeries(c: { handle: string; followers: number; followerGrowth30d: number }) {
  const r = random(`${c.handle}-growth`);
  const start = c.followers / (1 + c.followerGrowth30d / 100);
  return Array.from({ length: 30 }, (_, i) => {
    const t = i / 29;
    const wobble = i === 0 || i === 29 ? 0 : (r() - 0.5) * 0.12;
    return { day: 29 - i, followers: Math.round(start + (c.followers - start) * Math.max(0, Math.min(1, t + wobble))) };
  });
}
