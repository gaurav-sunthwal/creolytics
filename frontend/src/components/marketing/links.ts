import { Calculator, Percent, ScanSearch } from "lucide-react";
import { site } from "@/config/site";
import type { PlanName } from "@/types";

/** From the client's sheet. `soon`: not built yet, or not all of what the text says. `limited`: only part of it is in Free. */
type Feature = { title: string; text: string; plan: PlanName; href: string; soon?: boolean; limited?: boolean };
const compare = "/pricing#compare";
export const features: [group: string, items: Feature[]][] = [
  ["Find creators", [
    { title: "Discovery", text: "Filter and find high-fit creators fast", plan: "Free", href: "/#features", limited: true },
    { title: "Creator metrics", text: "Track public reach, engagement, and growth", plan: "Free", href: "/#profile", limited: true },
    { title: "AI search", text: "Find ideal creators using natural language", plan: "Plus", href: "/#features" },
  ]],
  ["Data and prices", [
    { title: "Creator data", text: "Access verified contacts and rate cards", plan: "Plus", href: compare },
    { title: "Proprietary insights", text: "Unlock analyst-vetted audience and brand intelligence", plan: "Plus", href: compare },
    { title: "Fair value pricing", text: "Calculate data-backed creator rates instantly", plan: "Plus", href: "/free-tools/reel-rate-calculator" },
  ]],
  ["Run campaigns", [
    { title: "Open campaign", text: "Post campaign briefs and receive creator bids", plan: "Plus", href: compare },
    { title: "Bulk outreach", text: "Pitch many creators with a single click", plan: "Plus", href: compare },
    { title: "Deal management", text: "Run contracts, deliverables, and approvals in one place", plan: "Max", href: compare },
    { title: "Escrow services", text: "Managed payouts assuring you safety", plan: "Max", href: compare, soon: true },
    { title: "Affiliate marketing", text: "Source affiliate creators ready for revenue-share deals", plan: "Max", href: compare },
  ]],
];
export const toolLinks = [
  { href: "/free-tools/reel-rate-calculator", icon: Calculator, title: "Reel rate calculator", text: "What a reel and a story should cost, in rupees" },
  { href: "/free-tools/engagement-calculator", icon: Percent, title: "Engagement calculator", text: "How a profile compares with others its size" },
  { href: "/free-tools/fake-follower-check", icon: ScanSearch, title: "Fake follower check", text: "How much of an audience looks real" },
];
const creators: [string, string][] = site.creatorsUrl ? [["For creators", site.creatorsUrl]] : [];
export const plainLinks: [string, string][] = [["Pricing", "/pricing"], ["For agencies", "/agencies"], ...creators, ["FAQ", "/#faq"]];

export const footerLinks = [
  ["Product", [["Discover", "/#features"], ["Creator profiles", "/#profile"], ["Security", "/#security"], ["Pricing", "/pricing"], ["For agencies", "/agencies"], ...creators]],
  ["Free tools", [["All tools", "/free-tools"], ...toolLinks.map((t) => [t.title, t.href])]],
  ["Company", [["About", "/about"], ["Contact", "/contact"], ["Book a demo", "/book-demo"], ["Architecture", "/architecture"], ["Running costs", "/costs"], ["Log in", "/login"]]],
  ["Legal", [["Privacy", "/privacy"], ["Terms", "/terms"], ["Photo credits", "/photo-credits"]]],
] as [string, [string, string][]][];
