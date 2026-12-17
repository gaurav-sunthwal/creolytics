/** Running-cost model for the costs page, on free tiers first. Every figure on that page comes from here. */

export const USD = 90; // assumed rupees per dollar

export const inputs = {
  creators: 15_000,
  visitorsPerDay: 1_000,
  pagesPerVisit: 3,
  pageMB: 0.5, // average transfer per page view, images included
  refreshDays: 14, // public stats re-read automatically
  dbAwakeHours: 12, // a day: analysts and clients at work, plus one nightly refresh window
  eventsPerDay: 2_000, // audit log rows: searches, unlocks, edits, approvals
  creatorKB: 5, // profile, rates, contacts, recent posts and indexes
  snapshotBytes: 150, // one stat snapshot per creator per refresh
  eventBytes: 300,
  imageKB: 120, // avatar plus three post thumbnails, stored in R2
  emailsPerDay: 40,
  lookupsPerDay: 100, // free profile look-ups on the website
};

/** Free allowances, checked 13 December 2026. */
export const free = {
  vercelGB: 100,
  vercelImages: 5_000,
  renderHours: 750,
  neonGB: 1,
  neonCuHours: 100,
  neonMinCu: 0.25,
  r2GB: 10,
  resendMonth: 3_000,
  contextCredits: 1_000,
  metaPerHour: 200,
};

export function model(i = inputs) {
  const pageViews = i.visitorsPerDay * 30 * i.pagesPerVisit;
  const refreshPerYear = 365 / i.refreshDays;
  const mb = {
    creators: (i.creators * i.creatorKB) / 1000,
    snapshots: (i.creators * refreshPerYear * i.snapshotBytes) / 1e6,
    audit: (i.eventsPerDay * 365 * i.eventBytes) / 1e6,
    accounts: 5,
  };
  const overhead = 1.2; // Postgres page and index overhead
  const firstYearMB = (mb.creators + mb.snapshots + mb.audit + mb.accounts) * overhead;
  const yearlyGrowthMB = (mb.snapshots + mb.audit) * overhead;
  // Bytes per creator after one year, without the audit log, which can be archived to R2.
  const perCreatorKB = (i.creatorKB + (refreshPerYear * i.snapshotBytes) / 1000) * overhead;

  return {
    pageViews,
    transferGB: (pageViews * i.pageMB) / 1000,
    mb, firstYearMB, yearlyGrowthMB,
    yearsInFreeDb: 1 + (free.neonGB * 1000 - firstYearMB) / yearlyGrowthMB,
    creatorsInFreeDb: Math.floor((free.neonGB * 1e6) / perCreatorKB / 1000) * 1000,
    cuHours: i.dbAwakeHours * 30 * free.neonMinCu,
    alwaysOnCuHours: 24 * 30 * free.neonMinCu,
    r2GB: (i.creators * i.imageKB) / 1e6,
    emails: i.emailsPerDay * 30,
    refreshPerDay: Math.ceil(i.creators / i.refreshDays),
    refreshHours: i.creators / i.refreshDays / free.metaPerHour,
    lookups: i.lookupsPerDay * 30,
  };
}

type Item = { what: string; low: number; high: number }; // dollars a month
const item = (what: string, low: number, high = low): Item => ({ what, low, high });

/** What the bill looks like as the product grows. */
export const stages: { name: string; who: string; items: Item[] }[] = [
  { name: "Before the first paying client", who: "No paying clients, up to 1,000 visitors a day", items: [] },
  {
    name: "First paying clients",
    who: "Up to about 30 clients, 1,000 visitors a day",
    items: [item("Vercel Pro, because the free plan is for non-commercial use only", 20)],
  },
  {
    name: "Growing",
    who: "About 100 clients, 3,000 visitors a day",
    items: [
      item("Vercel Pro", 20),
      item("Neon compute, once the database is awake most of the day", 15),
      item("Render Starter, so the API never sleeps or restarts on a free instance", 7),
      item("Resend, if emails pass 3,000 a month", 0, 20),
    ],
  },
  {
    name: "Busy",
    who: "About 300 clients, 10,000 visitors a day, 50,000 creators",
    items: [
      item("Vercel Pro, plus usage above the included amount", 20, 60),
      item("Neon on a larger always-on server", 40, 60),
      item("Render Standard, 2 GB of memory", 25),
      item("Resend Pro", 20),
      item("context.dev, for more YouTube and X look-ups", 20, 90),
    ],
  },
];

export const stageTotal = (items: Item[]) =>
  items.reduce((s, x) => ({ low: s.low + x.low * USD, high: s.high + x.high * USD }), { low: 0, high: 0 });
