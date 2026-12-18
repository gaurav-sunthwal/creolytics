import type { Plan, Role } from "../types/index.ts";

// Rename the product here. Every page, the browser tab, the share image and the support email read from this file.
const name = "Creolytics";

export const site = {
  name,
  tagline: "Stop guessing. Scale with real insights.",
  promise: "Real rates. Real followers. Verified by humans. Priced for Indian brands.",
  description: `${name} is India's human-verified creator database. Search Instagram creators by city, category, language and real reel rates.`,
  // Canonical URLs, the sitemap and share links all read this, so it must be the live domain in production.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.creolytics.in",
  /** The creators' portal. */
  creatorsUrl: process.env.NEXT_PUBLIC_CREATORS_URL ?? "https://creators.creolytics.in",
};

export const roles: Record<Role, { title: string; path: string }> = {
  client: { title: "Client", path: "/app" },
  analyst: { title: "Analyst", path: "/analyst" },
  admin: { title: "Admin", path: "/admin" },
};

// From the client's "Pricing and features" sheet. Seats aren't in it, so they are ours.
// An admin can change price and credits in Settings, which overrides these values.
export const plans: Plan[] = [
  { name: "Free", price: 0, credits: 10, seats: 2, blurb: "For a first look at creators and their numbers." },
  { name: "Plus", price: 10_000, credits: 1000, seats: 5, blurb: "For brands that contact creators and run campaigns." },
  { name: "Max", price: 50_000, credits: 10_000, seats: 15, blurb: "For agencies and teams with many campaigns at once." },
];

export const FREE_UNLOCKS = 10;

export const rupees = (price: number | null) => (price === null ? "Price on request" : `₹${price.toLocaleString("en-IN")}`);

/** The one role this app signs in. Each portal (brands, analysts, admin) is a separate app on its own address. */
export const appRole: Role = "client";
