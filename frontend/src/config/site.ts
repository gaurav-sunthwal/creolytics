import type { Plan, Role } from "../types/index.ts";

// Rename the product here. Every page, the browser tab, the share image and the support email read from this file.
const name = "Creolytics";

export const site = {
  name,
  tagline: "Stop guessing. Scale with real insights.",
  promise: "Real rates. Real followers. Verified by humans. Priced for Indian brands.",
  description: `${name} is India's human-verified creator database. Search Instagram creators by city, category, language and real reel rates.`,
  supportEmail: `hello@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.example`,
  // Canonical URLs, the sitemap and share links all read this, so it must be the live domain in production.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.creolytics.in",
  /** The creators' portal. Links to it show once this is set. */
  creatorsUrl: process.env.NEXT_PUBLIC_CREATORS_URL,
};

export const demoUsers: Record<Role, { name: string; title: string; email: string; path: string; about: string }> = {
  client: { name: "Tara & Thread", title: "Client", email: "brand@tarathread.example", path: "/app", about: "Search, unlock and shortlist creators" },
  analyst: { name: "Meera Nair", title: "Analyst", email: "meera@team.example", path: "/analyst", about: "Add creators and re-check old records" },
  admin: { name: "Kavita Rao", title: "Admin", email: "kavita@team.example", path: "/admin", about: "Approve entries, lists and accounts" },
};

// From the client's "Pricing and features" sheet. Seats aren't in it, so they are ours.
// An admin can change price and credits in Settings, which overrides these values.
export const plans: Plan[] = [
  { name: "Free", price: 0, credits: 10, seats: 2, blurb: "For a first look at creators and their numbers." },
  { name: "Plus", price: 10_000, credits: 1000, seats: 5, blurb: "For brands that contact creators and run campaigns." },
  { name: "Max", price: 50_000, credits: 10_000, seats: 15, blurb: "For agencies and teams with many campaigns at once." },
];

// TODO set real top-up prices.
export const topUps: { credits: number; price: number | null; note: string }[] = [
  { credits: 25, price: null, note: "For one extra shortlist" },
  { credits: 100, price: null, note: "For a full campaign" },
  { credits: 500, price: null, note: "For a busy season" },
];

export const FREE_UNLOCKS = 10;

export const rupees = (price: number | null) => (price === null ? "₹[PRICE]" : `₹${price.toLocaleString("en-IN")}`);

/** The one role this app signs in. Each portal (brands, analysts, admin) is a separate app on its own address. */
export const appRole: Role = "client";
