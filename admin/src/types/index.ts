export type Role = "client" | "analyst" | "admin";
export type PlanName = "Starter" | "Growth" | "Agency";
export type Tier = "Metro" | "Tier 2";
export type Gender = "Female" | "Male" | "Non-binary";
/** draft → pending (submitted) → review → live | changes (needs changes) | rejected. inactive is archived. */
export type CreatorStatus = "draft" | "pending" | "review" | "changes" | "live" | "rejected" | "inactive";
export type RequestStatus = "pending" | "approved" | "rejected";
export type Decision = "approve" | "reject" | "changes";

export type PostStat = { label: string; views: number; likes: number; comments: number };

export type Creator = {
  id: string;
  name: string;
  handle: string;
  /** Missing on the demo data, which is all Instagram. */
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
};

export type Analyst = { id: string; name: string; email: string; avgMinutes: number; weeklyTarget: number; status: "active" | "invited" | "suspended" };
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
export type Plan = { name: PlanName; price: number | null; credits: number; seats: number; blurb: string; features: string[] };

export type Settings = {
  plans: { name: PlanName; price: number | null; credits: number }[];
  /** Unlocks in any one hour. Flag marks the account for review, block stops further unlocks. */
  flagPerHour: number;
  blockPerHour: number;
  reverifyDays: number;
  /** Lets admins turn off individual permissions per role. */
  permissions: Record<string, Record<Role, boolean>>;
};

export type State = {
  creators: Creator[];
  clients: Client[];
  analysts: Analyst[];
  members: Member[];
  unlocks: Unlock[];
  lists: Shortlist[];
  requests: ListRequest[];
  searches: SavedSearch[];
  invoices: Invoice[];
  audit: AuditEvent[];
  settings: Settings;
  /** When each role last opened its notifications. */
  readAt: Record<Role, number>;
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
};

export type Sort = "relevance" | "followers" | "engagement" | "quality" | "price" | "newest";

/** A creator as a client may see it. Contact details are missing, not just hidden, until the creator is unlocked. */
export type ClientCreator = Omit<Creator, "email" | "phone" | "notes" | "dmProof" | "reviewComment" | "report"> & {
  unlocked: boolean;
  email?: string;
  phone?: string;
  notes?: string;
};

export type Benchmark = { label: string; average: number; diffPct: number; sample: number };
export type Notification = { id: string; at: number; title: string; text: string; href: string };
export type Profile = Pick<Creator, "name" | "followers" | "posts" | "avgReelViews" | "engagementRate" | "fakeFollowerPct" | "qualityScore" | "followerGrowth30d" | "recentPosts">;
/** Invented demo data, where every number is filled in. */
export type SampleProfile = { [K in keyof Profile]: NonNullable<Profile[K]> };
