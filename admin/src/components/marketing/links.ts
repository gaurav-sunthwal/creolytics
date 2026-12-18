import { BadgeCheck, Calculator, Percent, ScanSearch, Search, ShieldCheck, ListChecks } from "lucide-react";

export const productLinks = [
  { href: "/#features", icon: Search, title: "Discover", text: "Search by city, category, language and budget" },
  { href: "/#profile", icon: BadgeCheck, title: "Creator profiles", text: "Quality score, real rates and audience checks" },
  { href: "/#features", icon: ListChecks, title: "Shortlists", text: "Plan a campaign and see what it costs" },
  { href: "/#security", icon: ShieldCheck, title: "Security", text: "Approvals, watermarks and a full audit log" },
];
export const toolLinks = [
  { href: "/free-tools/reel-rate-calculator", icon: Calculator, title: "Reel rate calculator", text: "What a reel and a story should cost, in rupees" },
  { href: "/free-tools/engagement-calculator", icon: Percent, title: "Engagement calculator", text: "How a profile compares with others its size" },
  { href: "/free-tools/fake-follower-check", icon: ScanSearch, title: "Fake follower check", text: "Signs of bought or inactive followers" },
];
export const plainLinks = [["Pricing", "/pricing"], ["For agencies", "/agencies"], ["FAQ", "/#faq"]] as const;

export const footerLinks = [
  ["Product", [["Discover", "/#features"], ["Creator profiles", "/#profile"], ["Security", "/#security"], ["Pricing", "/pricing"], ["For agencies", "/agencies"]]],
  ["Free tools", [["All tools", "/free-tools"], ...toolLinks.map((t) => [t.title, t.href])]],
  ["Company", [["About", "/about"], ["Contact", "/contact"], ["Book a demo", "/book-demo"], ["Architecture", "/architecture"], ["Running costs", "/costs"], ["Log in", "/login"]]],
  ["Legal", [["Privacy", "/privacy"], ["Terms", "/terms"], ["Photo credits", "/photo-credits"]]],
] as [string, [string, string][]][];
