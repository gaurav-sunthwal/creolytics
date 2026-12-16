import type { Creator, CreatorStatus } from "@/types";

export const CONTACT_TYPES = ["email", "phone", "whatsapp", "manager_name", "manager_email", "manager_phone"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];
export type ContactSource = "creator" | "agency" | "bio" | "other";
export const CONTENT_TYPES = [["reels", "Reels"], ["static", "Static posts"], ["carousels", "Carousels"], ["long_video", "Long video"], ["stories", "Stories"]] as const;
export const PAYMENT_TYPES = [["barter", "Barter"], ["performance", "Performance (commission)"], ["paid", "Paid"]] as const;
export const RATE_KEYS = [["reel", "Reel"], ["story", "Story"], ["post", "Post"], ["youtube", "YouTube video"]] as const;
export const SOURCES: [ContactSource, string][] = [["creator", "Creator directly"], ["agency", "Agency"], ["bio", "Bio or website"], ["other", "Other"]];

export type LinkResult = "saved" | "review" | "duplicate" | "claimed" | "quota_full" | "below_minimum" | "idle" | "not_found" | "invalid" | "error";
export type Board = {
  platforms: { id: string; label: string }[];
  categories: { name: string; added: number; limit: number }[];
  today: number;
  target: number | null;
  recent: { id: number; platform: string; handle: string; result: LinkResult; creatorId: string | null; at: number }[];
};
export type Submitted = { result: LinkResult; message: string; today: number; creatorId: string | null };

export type Range = { min?: number | null; max?: number | null };
export type Consent = { given: boolean; date?: string | null; method?: string };

/** What the form sends. Numbers aren't here: they come from the platform and can't be typed. */
export type EntryInput = {
  name?: string;
  summary?: string;
  category?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  niches?: string[];
  subNiche?: string;
  contentTypes?: string[];
  languages?: string[];
  city?: string;
  state?: string;
  gender?: string;
  paymentTypes?: string[];
  rateCard?: Partial<Record<string, Range>>;
  collabs?: { brand: string; link: string }[];
  contacts?: Partial<Record<ContactType, { value: string; source: ContactSource }>>;
  consent?: Consent;
  notes?: string;
};

/** Worked out by the server from recent posts. Null means there weren't enough posts, or the platform doesn't give the number. */
export type Metrics = {
  postsUsed: number; enough: boolean; medianViews: number | null; averageViews: number | null; engagementRate: number | null;
  outliers: { url: string; views: number; at: string }[]; lastPostedAt: string | null; postsPerWeek: number;
  /** Missing on numbers read before 15 Dec 2026. See docs/logic/creator-score.md. */
  report?: { checks?: { label: string; ok: boolean | null; text: string }[] };
};

/** One of the analyst's own creators. Contacts are always masked. */
export type Entry = Creator & {
  /** What the creator told us themselves, on their own link. */
  shared?: { at: string; rates: Record<string, number>; audience: object } | null;
  platform: string;
  youtubeUrl: string | null;
  niches: string[];
  subNiche: string;
  contentTypes: string[];
  state: string;
  paymentTypes: string[];
  rateCard: Record<string, Range>;
  collabs: { brand: string; link: string }[];
  consent: Consent | null;
  flags: string[];
  fieldComments: Record<string, string>;
  contacts: Partial<Record<ContactType, string>>;
  externalId: string | null;
  profileUrl: string | null;
  /** The link in their public profile, often a page with their contacts. */
  website?: string;
  summary: string;
  metrics: Metrics | null;
  ai: { category: string; confidence: number } | null;
  statsAt: number | null;
};
export type EntryDetail = Entry & {
  contactSources: Partial<Record<ContactType, ContactSource>>;
  history: { from: CreatorStatus | null; to: CreatorStatus; comment: string | null; at: number }[];
};

type Counts = { added: number; needsCheck: number; duplicates: number; refused: number };
export type Dashboard = {
  today: Counts; month: Counts; live: number; waiting: number; needsChanges: number; rejected: number; approvalRate: number | null;
  target: { daily: number; monthly: number }; perDay: { day: string; count: number }[];
};

export type LeadStage = "to_contact" | "contacted" | "replied" | "agreed" | "submitted";
export const STAGES: [LeadStage, string][] = [["to_contact", "To contact"], ["contacted", "Contacted"], ["replied", "Replied"], ["agreed", "Agreed"], ["submitted", "Added"]];
export type Lead = { id: string; handle: string; stage: LeadStage; note: string; claimedUntil: number };

export type Guide = { categories: string[]; templates: { channel: "dm" | "email" | "whatsapp"; title: string; body: string }[]; guidelines: string };

/** Someone clients asked us to add. `gained` is the follower change since our first reading, null with only one. */
export type RequestedCreator = { platform: "instagram" | "youtube"; handle: string; clients: number; at: number; followers: number | null; gained: number | null };
