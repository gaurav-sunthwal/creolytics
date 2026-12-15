import type { Creator, CreatorStatus } from "@/types";

export const CONTACT_TYPES = ["email", "phone", "whatsapp", "manager_name", "manager_email", "manager_phone"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];
export type ContactSource = "creator" | "agency" | "bio" | "other";
export const CONTENT_TYPES = [["reels", "Reels"], ["static", "Static posts"], ["carousels", "Carousels"], ["long_video", "Long video"], ["stories", "Stories"]] as const;
export const PAYMENT_TYPES = [["barter", "Barter"], ["performance", "Performance (commission)"], ["paid", "Paid"]] as const;
export const RATE_KEYS = [["reel", "Reel"], ["story", "Story"], ["post", "Post"], ["youtube", "YouTube video"]] as const;
export const SOURCES: [ContactSource, string][] = [["creator", "Creator directly"], ["agency", "Agency"], ["bio", "Bio or website"], ["other", "Other"]];

export type Range = { min?: number | null; max?: number | null };
export type Consent = { given: boolean; date?: string | null; method?: string };

/** What the analyst's form sends. Every field is optional so a draft can be saved half-filled. */
export type EntryInput = {
  instagramUrl?: string;
  name?: string;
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

/** An entry as the API returns it. contacts are masked after submit, and full only while it is a draft. */
export type Entry = Creator & {
  youtubeUrl: string | null;
  niches: string[];
  subNiche: string;
  contentTypes: string[];
  state: string;
  paymentTypes: string[];
  rateCard: Record<string, Range>;
  collabs: { brand: string; link: string }[];
  consent: Consent | null;
  statsUnavailable: string | null;
  flags: string[];
  fieldComments: Record<string, string>;
  contacts: Partial<Record<ContactType, string>>;
};

export type EntryDetail = Entry & {
  contactSources: Partial<Record<ContactType, ContactSource>>;
  history: { from: CreatorStatus | null; to: CreatorStatus; comment: string | null; at: number }[];
  corrections: Correction[];
};

export type Correction = { id: string; creatorId: string; field: string; value: unknown; reason: string; status: "pending" | "approved" | "rejected"; comment: string | null; at: number; decidedAt: number | null };

type Counts = { drafts: number; submitted: number; approved: number; sentBack: number; rejected: number };
export type Dashboard = { today: Counts; month: Counts; approvalRate: number | null; target: { daily: number; monthly: number }; perDay: { day: string; count: number }[]; needsChanges: number };

export type Stats =
  | { available: true; handle: string; name: string; picture: string | null; followers: number; mediaCount: number; engagementRate: number | null; avgViews: number | null; lastPostAt: string | null }
  | { available: false; reason: "not_found" | "not_business" | "error"; message: string };

export type LeadStage = "to_contact" | "contacted" | "replied" | "agreed" | "submitted";
export const STAGES: [LeadStage, string][] = [["to_contact", "To contact"], ["contacted", "Contacted"], ["replied", "Replied"], ["agreed", "Agreed"], ["submitted", "Submitted"]];
export type Lead = { id: string; handle: string; stage: LeadStage; note: string; claimedUntil: number };

export type Guide = { niches: string[]; templates: { channel: "dm" | "email" | "whatsapp"; title: string; body: string }[]; guidelines: string };
