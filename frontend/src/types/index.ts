import type { Overview, SharedAudience } from "../lib/share.ts";

export type Role = "client" | "analyst" | "admin";
export type PlanName = "Basic" | "Plus" | "Pro" | "Max";
export type Tier = "Metro" | "Tier 2";
export type Gender = "Female" | "Male" | "Non-binary";
export type CreatorStatus = "pending" | "changes" | "live" | "rejected" | "inactive";
export type RequestStatus = "pending" | "approved" | "rejected";
export type Decision = "approve" | "reject" | "changes";

export type PostStat = { label: string; views: number; likes: number; comments: number; /** Only after an unlock. */ url?: string };

export type Creator = {
  id: string;
  name: string;
  handle: string;
  platform?: string;
  category: string;
  city: string;
  tier: Tier;
  languages: string[];
  gender: Gender;
  followers: number;
  posts: number;
  // Null means Instagram's public data doesn't give us this number. Never fill it with a guess.
  avgReelViews: number | null;
  engagementRate: number | null;
  fakeFollowerPct: number | null;
  qualityScore: number | null;
  /** Percent change over the last 30 days. */
  followerGrowth30d: number | null;
  ratePerReel: number;
  /** 0 means the creator did not quote a story rate. */
  ratePerStory: number;
  /** Fields we filled with an estimate and nobody has confirmed, such as "rate.reel" or "city". */
  estimated?: string[];
  email: string;
  phone: string;
  /** Contact, rates and proof collected by this analyst. */
  verifiedBy: string;
  lastVerifiedAt: number;
  addedAt: number;
  status: CreatorStatus;
  isRising: boolean;
  recentPosts: PostStat[];
  notes: string;
  dmProof: string;
  reviewComment?: string;
  decidedAt?: number;
  /** Set when a client reports wrong data. Sends the creator to the re-verify queue. */
  report?: { reason: string; at: number };
};

export type Client = {
  id: string;
  company: string;
  type: "Brand" | "Agency";
  plan: PlanName;
  credits: number;
  seats: number;
  status: "active" | "limited" | "suspended";
  lastActiveAt: number;
  needsSetup?: boolean; // New, and hasn't said what their role is yet.
};

export type Analyst = { id: string; name: string; email: string; avgMinutes: number; weeklyTarget: number; status: "active" | "invited" };
export type Member = { id: string; clientId: string; name: string; email: string; role: "Owner" | "Member"; status: "active" | "invited" };
export type Unlock = { clientId: string; creatorId: string; at: number; via: "single" | "list" };
export type Shortlist = { id: string; clientId: string; name: string; creatorIds: string[]; notes: Record<string, string>; createdAt: number };

/** Holds its own copy of the list, so the admin approves exactly what the client gets. */
export type ListRequest = {
  id: string;
  clientId: string;
  listId: string;
  listName: string;
  creatorIds: string[];
  campaign: string;
  purpose: string;
  startDate: string;
  status: RequestStatus;
  at: number;
  comment?: string;
  decidedAt?: number;
};

export type AuditEvent = { id: string; at: number; actor: string; role: Role; action: string; detail: string; ip: string };
export type SavedSearch = { id: string; clientId: string; name: string; filters: Filters };
export type Invoice = { id: string; clientId: string; at: number; item: string; amount: number | null };
/** `price` is for a month and `yearly` for 12 months, paid at once. `credits` are for a month. */
export type Plan = { name: PlanName; price: number | null; yearly: number | null; credits: number; seats: number; blurb: string };

export type Settings = {
  plans: Pick<Plan, "name" | "price" | "yearly" | "credits">[];
  /** Unlocks in any one hour. Flag marks the account for review, block stops further unlocks. */
  flagPerHour: number;
  blockPerHour: number;
  reverifyDays: number;
  /** Lets admins turn off individual permissions per role. */
  permissions: Record<string, Record<Role, boolean>>;
};

export type Filters = {
  q: string;
  category: string;
  city: string;
  tier: string;
  language: string;
  gender: string;
  minFollowers: number | null;
  maxFollowers: number | null;
  minViews: number | null;
  minEngagement: number | null;
  maxFake: number | null;
  minQuality: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  rising: boolean;
  recent: boolean;
  /** No warning signs in the audience check. */
  clear: boolean;
  /** Runs their own profile here, so they can get an offer. */
  joined: boolean;
  platform: "" | "instagram" | "youtube";
  /** A word in recent captions; "#tag" for a hashtag. */
  caption: string;
  bio: string;
  /** Posted in the last this many days. */
  postedWithin: number | null;
  hasEmail: boolean;
  hasPhone: boolean;
  /** 30-day follower growth, %. */
  minGrowth: number | null;
  /** Worked with, and never worked with, from their paid posts. */
  brand: string;
  noBrand: string;
  barter: boolean;
};

export type Sort = "relevance" | "followers" | "engagement" | "quality" | "price" | "newest";

export type ContactField = "email" | "phone";

/** A creator as a client may see it. Contact details are missing, not just hidden, until the creator is unlocked. */
export type ClientCreator = Omit<Creator, "ratePerReel" | "ratePerStory" | "email" | "phone" | "notes" | "dmProof" | "reviewComment" | "report"> & {
  /** The same person's other platform, when they run both on one login. Its numbers open when either one is unlocked. */
  also?: ClientCreator[];
  confirmedRates?: Record<string, number> | null;
  unlocked: boolean;
  bio?: string | null;
  ratePerReel: number | null;
  ratePerStory: number | null;
  /** Which are on file, after an unlock. The values come one at a time from creatorService.contact. */
  contacts?: ContactField[];
  notes?: string;
  /** After an unlock: the contact is the manager's, not the creator's. */
  manager?: boolean;
  summary?: string;
  contentTypes?: string[];
  /** Brands named in their sponsored posts. */
  brands?: string[];
  medianViews?: number | null;
  /** 25th to 75th percentile of recent videos' views. */
  viewRange?: [number, number] | null;
  /** Median views of their sponsored videos and of the others. Null when there are too few to compare. */
  adViews?: number | null;
  normalViews?: number | null;
  /** When the platform last gave us the numbers. Missing for creators an analyst typed in. */
  statsAt?: number | null;
  /** What the score is made of. Points are null when there wasn't enough to judge. */
  scoreParts?: { key: "engagement" | "reach" | "audience" | "steady" | "active"; points: number | null }[];
  audience?: Audience | null;
  /** Kinds of product that fit their posts. The AI's view. */
  bestFor?: string[];
  /** Their picture. Only after an unlock: a face names them. */
  avatar?: string | null;
  /** What creators this size usually get. */
  usual?: { views: number; engagement: number } | null;
  /** The creator gave this main price themselves, on their own link. */
  priceConfirmed?: boolean;
  audienceShared?: boolean;
  /** Their audience in their own words. Only after an unlock. */
  shared?: { at: string; audience: SharedAudience; source?: string | null; overview?: Overview | null } | null;
  /** Runs their own profile here, so they can get an offer. */
  joined?: boolean;
  /** The full report. Only after an unlock. */
  analysis?: Analysis | null;
};

/** clear: no warning signs. check: one. careful: two or more. */
export type Audience = "clear" | "check" | "careful";

/** Worked out by the server: docs/logic/creator-score.md. YouTube creators get only the first group until YouTube approves scores. */
export type Analysis = {
  top: { at: string; views: number; likes: number | null; comments: number | null; url: string; times: number | null }[];
  hashtags: string[];
  ads: number;
  posts: number;
  history: { day: string; followers: number }[];
  facts: { follows?: number | null; totalViews?: number | null; since?: string | null };
  postsPerWeek: number | null;
  watchers: string;
  cautions: string[];
  /** The AI's reading of their posts. Missing until the AI has been asked. */
  insights?: Insights | null;

  /** Averages per format, for every post and for paid ones alone. */
  breakdown?: { kind: string; ads: boolean; posts: number; views: number | null; likes: number | null; comments: number | null; rate: number | null }[];
  commentsPer100Likes?: number | null;
  gained30d?: number | null;
  checks?: { label: string; ok: boolean | null; text: string }[];
  expected?: { low: number; high: number } | null;
  reactions?: number | null;
  fairPrice?: { min: number; max: number } | null;
  trendPct?: number | null;
  usualEngagement?: number;
  usualViews?: number;
  formats?: { kind: string; posts: number; reactions: number }[];
  bestTime?: string | null;
  times?: { part: string; posts: number; reactions: number }[];
};

/** Opinions, never measurements: no platform tells us who follows someone else. */
export type Insights = {
  values: string[]; personality: string; archetype: string; why: string; themes: string[]; tone: string; style: string; goals: string[]; integrations: string[];
  ages: string[]; gender: string; places: string[]; languages: string[]; interests: string[];
};

/** Their public page, read from the platform's own API. Only after an unlock. */
export type CreatorPublicPage = { bio: string; posts: { at: string; kind: string; url: string; text: string; thumb: string | null; views: number | null; likes: number | null; comments: number | null; /** Marked or worded as paid. */ ad?: boolean }[] };

export type Benchmark = { label: string; average: number; diffPct: number; sample: number };
export type Notification = { id: string; at: number; title: string; text: string; href: string };
