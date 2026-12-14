import type { Plan, Role } from "../types/index.ts";

// Rename the product here. Every page, the browser tab, the share image and the support email read from this file.
const name = "Creolytics";

export const site = {
  name,
  tagline: "Find the right creators. Verified by people, not bots.",
  promise: "Real rates. Real followers. Verified by humans. Priced for Indian brands.",
  description: `${name} is India's human-verified creator database. Search Instagram creators by city, category, language and real reel rates.`,
  supportEmail: `hello@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.example`,
  // Canonical URLs, the sitemap and share links all read this, so it must be the live domain in production.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.creolytics.in",
};

export const demoUsers: Record<Role, { name: string; title: string; email: string; path: string; about: string }> = {
  client: { name: "Tara & Thread", title: "Client", email: "brand@tarathread.example", path: "/app", about: "Search, unlock and shortlist creators" },
  analyst: { name: "Meera Nair", title: "Analyst", email: "meera@team.example", path: "/analyst", about: "Add creators and re-check old records" },
  admin: { name: "Kavita Rao", title: "Admin", email: "kavita@team.example", path: "/admin", about: "Approve entries, lists and accounts" },
};

// TODO set real monthly prices in rupees (for example 9999). While a price is null the site shows "₹[PRICE]".
// An admin can also change price and credits in Settings, which overrides these values in that browser.
export const plans: Plan[] = [
  {
    name: "Starter", price: null, credits: 50, seats: 2,
    blurb: "For brands running their first creator campaigns.",
    features: ["Every search filter", "Shortlists by campaign", "Approved list requests"],
  },
  {
    name: "Growth", price: null, credits: 200, seats: 5,
    blurb: "For teams that work with creators every month.",
    features: ["Everything in Starter", "Saved searches for the team", "Priority on list requests"],
  },
  {
    name: "Agency", price: null, credits: 1000, seats: 15,
    blurb: "For agencies running campaigns for many brands.",
    features: ["Everything in Growth", "A workspace for each brand", "Custom research by our analysts"],
  },
];

// TODO set real top-up prices.
export const topUps: { credits: number; price: number | null; note: string }[] = [
  { credits: 25, price: null, note: "For one extra shortlist" },
  { credits: 100, price: null, note: "For a full campaign" },
  { credits: 500, price: null, note: "For a busy season" },
];

export const FREE_UNLOCKS = 10;

/** Yearly billing gives two months free. */
export const yearlyPerMonth = (price: number | null) => (price === null ? null : Math.round((price * 10) / 12));
export const rupees = (price: number | null) => (price === null ? "₹[PRICE]" : `₹${price.toLocaleString("en-IN")}`);

/** The one role this app signs in. Each portal (brands, analysts, admin) is a separate app on its own address. */
export const appRole: Role = "client";
