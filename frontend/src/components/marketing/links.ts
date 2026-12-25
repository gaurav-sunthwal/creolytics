import { Calculator, Percent, ScanSearch } from "lucide-react";
import { site } from "@/config/site";
import type { PlanName } from "@/types";

/** From the client's "Pricing and features" sheet. `soon`: not built yet, or not all of what the text says. */
type Feature = { title: string; text: string; plan: PlanName; href: string; soon?: boolean };
const compare = "/pricing#compare";
export const features: [group: string, items: Feature[]][] = [
  ["Find creators", [
    { title: "Fake follower detection", text: "See the signs of bought followers", plan: "Basic", href: "/free-tools/fake-follower-check" },
    { title: "Creator metrics", text: "Followers, engagement, views and posting rate", plan: "Basic", href: "/#profile" },
    { title: "Chrome extension", text: "Creator stats and prices while you browse profiles", plan: "Basic", href: compare, soon: true },
    { title: "Filtered discovery", text: "Search by niche, tier, location, engagement and budget", plan: "Plus", href: "/#features" },
    { title: "AI search", text: "Describe your campaign in plain words", plan: "Plus", href: "/#features" },
  ]],
  ["Data and prices", [
    { title: "Audience insights", text: "Audience by age, gender and location", plan: "Plus", href: compare },
    { title: "Unique follower reach", text: "Net new reach, without audience overlap", plan: "Plus", href: compare, soon: true },
    { title: "Benchmark pricing", text: "Fair rate estimates, so you don't overpay", plan: "Pro", href: "/free-tools/reel-rate-calculator" },
    { title: "Creator PDF report", text: "Stats, quality and price in a file you can share", plan: "Pro", href: compare },
    { title: "Social sentiment", text: "What comments say about tone and brand safety", plan: "Pro", href: compare, soon: true },
  ]],
  ["Run campaigns", [
    { title: "Chat", text: "Agree rates and share briefs in the app", plan: "Plus", href: compare },
    { title: "Bulk outreach", text: "Write to many creators at once", plan: "Pro", href: compare },
    { title: "Masked calls", text: "Call creators without sharing numbers", plan: "Pro", href: compare, soon: true },
    { title: "Contracts", text: "Ready agreements with digital sign-off", plan: "Pro", href: compare, soon: true },
    { title: "Campaign management", text: "Briefs, approvals and live links in one place", plan: "Max", href: compare },
    { title: "Affiliate marketing", text: "Tracked links that pay creators on sales", plan: "Max", href: compare },
    { title: "ROI analytics", text: "What you spent against views, clicks and orders", plan: "Max", href: compare },
    { title: "Escrow", text: "Funds held until the agreed work goes live", plan: "Max", href: compare, soon: true },
  ]],
];
export const toolLinks = [
  { href: "/free-tools/reel-rate-calculator", icon: Calculator, title: "Reel rate calculator", text: "What a reel and a story should cost, in rupees" },
  { href: "/free-tools/engagement-calculator", icon: Percent, title: "Engagement calculator", text: "How many followers react to a profile's posts" },
  { href: "/free-tools/fake-follower-check", icon: ScanSearch, title: "Fake follower check", text: "Signs of bought or inactive followers" },
];
const creators: [string, string] = ["For creators", site.creatorsUrl];
export const plainLinks: [string, string][] = [["Pricing", "/pricing"], creators, ["FAQ", "/#faq"], ["Contact", "/contact"]];

export const footerLinks = [
  ["Features", [...features.flatMap(([, items]) => items).filter((f) => !f.soon).map((f) => [f.title, f.href]), ["Pricing", "/pricing"]]],
  ["Free tools", [["All tools", "/free-tools"], ...toolLinks.map((t) => [t.title, t.href])]],
  ["Company", [["About", "/about"], ["Contact", "/contact"], ["Book a demo", "/book-demo"], creators, ["Analyst portal", site.analystUrl]]],
  ["Legal", [["Privacy", "/privacy"], ["Terms", "/terms"], ["Credits", "/photo-credits"]]],
] as [string, [string, string][]][];
