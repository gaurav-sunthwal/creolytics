import type { Creator } from "@/types";

export const CONTACT_TYPES = ["email", "phone", "whatsapp", "manager_name", "manager_email", "manager_phone"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];
export type ContactSource = "creator" | "agency" | "bio" | "other";

export type Range = { min?: number | null; max?: number | null };
export type Consent = { given: boolean; date?: string | null; method?: string };

/** Worked out by the server from recent posts. Null means there weren't enough posts, or the platform doesn't give the number. */
export type Metrics = {
  postsUsed: number; enough: boolean; medianViews: number | null; averageViews: number | null; engagementRate: number | null;
  outliers: { url: string; views: number; at: string }[]; lastPostedAt: string | null; postsPerWeek: number;
  /** Missing on numbers read before 15 Dec 2026. See docs/logic/creator-score.md. */
  report?: { checks?: { label: string; ok: boolean | null; text: string }[] };
};

/** A creator as the admin API returns it. Contacts are always masked; reveal shows them. */
export type Entry = Creator & {
  /** What the creator told us themselves, on their own link. */
  shared?: { at: string; rates: Record<string, number>; audience: object } | null;
  platform: string;
  state: string;
  subNiche: string;
  youtubeUrl: string | null;
  rateCard: Record<string, Range>;
  consent: Consent | null;
  statsUnavailable: string | null;
  flags: string[];
  contacts: Partial<Record<ContactType, string>>;
  // Set on creators added from a link.
  externalId: string | null;
  profileUrl: string | null;
  secondaryCategory: string;
  summary: string;
  metrics: Metrics | null;
  ai: { category: string; confidence: number; isBrand: boolean; model: string; at: string } | null;
  statsAt: number | null;
};

/** How adding creators works. Stored with the other settings; the server fills in defaults. */
export type CollectionSettings = {
  categories: string[];
  defaultQuota: number;
  /** Only where a category's limit differs from defaultQuota. */
  quotas: Record<string, Record<string, number>>;
  minFollowers: Record<string, number>;
  maxIdleDays: number;
  linksPerDay: number;
  llm: { monthlyCapInr: number; inputInrPerMillion: number; outputInrPerMillion: number };
  youtubeEngagement: boolean;
  /** Outreach messages and guidelines, which analysts can read. */
  templates?: { channel: "dm" | "email" | "whatsapp"; title: string; body: string }[];
  guidelines?: string;
};

export type Collection = {
  boards: { platform: string; label: string; categories: { name: string; added: number; limit: number }[] }[];
  analysts: { name: string; results: Partial<Record<string, number>>; addedToday: number; perDay: { day: string; count: number }[] }[];
  usage: { service: string; calls: number; errors: number; units: number }[];
  llm: { spentInr: number; capInr: number };
  jobs: { id: number; job: string; startedAt: number; finishedAt: number | null; done: number; failed: number; note: string }[];
};
