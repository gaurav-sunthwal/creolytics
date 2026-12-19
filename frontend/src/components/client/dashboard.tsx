"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Coins, LockOpen, Send } from "lucide-react";
import { brands } from "@/components/marketing/brand-icons";
import { editorial } from "@/components/marketing/editorial";
import { FlowPath } from "@/components/marketing/flow";
import { GoArrow } from "@/components/marketing/go-arrow";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Loaded, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { count, full } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import { cn } from "@/lib/utils";
import { DashboardCreators } from "./dashboard-creators";
import { useCreatorActions } from "./use-creator-actions";
import styles from "./dashboard.module.css";

type Dashboard = Awaited<ReturnType<typeof creatorService.dashboard>>;

// The four paths converge behind the lookup field. Coordinates are in a 400 × 100 viewBox.
const sites = [
  { id: "instagram", x: 65, y: 44, path: "M-20 -112 C-20 2 3 16 65 44 S130 75 184 106" },
  { id: "youtube", x: 155, y: 25, path: "M36 -84 C87 1 137 -43 155 25 S180 68 195 108" },
  { id: "x", x: 245, y: 25, path: "M360 -97 C333 -37 262 -39 245 25 S218 67 205 108" },
  { id: "linkedin", x: 335, y: 44, path: "M508 -16 C436 40 380 14 335 44 S265 73 216 106" },
] as const;
type Site = typeof sites[number]["id"];

function QuickLookup() {
  const [platform, setPlatform] = useState<Site>("instagram");
  return (
    <section aria-label="Profile lookup" className={styles.lookup}>
      <div role="group" aria-label="Choose a platform" className={styles.network}>
        <svg aria-hidden viewBox="0 0 400 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {sites.map(({ id, path }, i) => (
            <g key={id}>
              <path d={path} fill="none" stroke="currentColor" strokeOpacity={id === platform ? .65 : .28} vectorEffect="non-scaling-stroke" />
              <FlowPath d={path} delay={i * .32} duration={1.9} cycles={2} className="text-[#d3f2bf]" />
            </g>
          ))}
          <FlowPath key={platform} d={sites.find(site => site.id === platform)!.path} width={3} duration={.76} cycles={1} />
        </svg>
        {sites.map(({ id, x, y }) => (
          <button key={id} type="button" aria-pressed={platform === id} aria-label={brands[id].name} title={brands[id].name}
            onClick={() => setPlatform(id)} className={styles.site} style={{ left: `${x / 4}%`, top: `${y}%` }}>
            <svg aria-hidden viewBox="0 0 24 24" className="size-[45%] fill-current"><path d={brands[id].path} /></svg>
          </button>
        ))}
      </div>
      <ProfileSearch base="/app/lookup" selection={{ value: platform, onChange: setPlatform, compact: true }} className="relative text-center" />
    </section>
  );
}

function Welcome({ client, categories }: Pick<Dashboard, "client" | "categories">) {
  const favourites = new Intl.ListFormat("en-IN").format(categories.filter(Boolean).slice(0, 3));
  return (
    <div className={cn(editorial.variable, styles.welcome)}>
      <div className={styles.intro}>
        <PageHeader title={<>Welcome back, <em>{client.company}</em></>}>
          {favourites ? `You’ve unlocked the most creators in ${favourites}.` : "Compare creator rates and views, or start with a campaign budget."}
        </PageHeader>
        <div className="rise flex flex-wrap gap-2.5 [--d:100ms]">
          <Button asChild className="gap-1 bg-[#d3f2bf] text-[#092f29] hover:bg-[#e5fad8]">
            <Link href="/app/discover">Find creators <GoArrow /></Link>
          </Button>
          <Button asChild className="border-white/40 bg-transparent hover:border-white/65 hover:bg-white/10">
            <Link href="/app/plan">Plan a campaign</Link>
          </Button>
        </div>
      </div>
      <QuickLookup />
    </div>
  );
}

function Activity({ client, planCredits, unlockedThisMonth, lists, pending }: Dashboard) {
  const balance = client.credits;
  const share = balance > 0 ? balance / Math.max(planCredits, balance) : 0;
  const links = [
    { href: "/app/billing", icon: Coins, title: count(balance, "credit") + " left", note: `${client.plan} plan` },
    { href: "/app/unlocked", icon: LockOpen, title: count(unlockedThisMonth, "unlock"), note: "Last 30 days" },
    { href: "/app/shortlists", icon: Bookmark, title: count(lists, "shortlist"), note: "Saved creators" },
    { href: "/app/requests", icon: Send, title: `${full(pending)} pending`, note: "List requests" },
  ];
  return (
    <nav aria-label="Workspace activity" className={styles.activity}>
      {links.map(({ href, icon: Icon, title, note }) => (
        <Link key={href} href={href} className="group">
          <span aria-hidden className="relative grid size-10 shrink-0 place-items-center text-primary">
            {href === "/app/billing" && (
              <svg viewBox="0 0 40 40" className="absolute size-full -rotate-90 fill-none stroke-[2.5]">
                <circle cx="20" cy="20" r="18" className="stroke-secondary" />
                {share > 0 && <circle cx="20" cy="20" r="18" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - share}
                  strokeLinecap="round" className={cn("stroke-current", styles.balance)} />}
              </svg>
            )}
            <Icon size={20} strokeWidth={1.7} className="transition-transform duration-300 group-hover:scale-110" />
          </span>
          <span>
            <span className="block font-medium">{title}</span>
            <span className="block text-small text-muted-foreground">{note}</span>
          </span>
        </Link>
      ))}
    </nav>
  );
}

export function ClientDashboard() {
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: creatorService.dashboard });
  const actions = useCreatorActions();
  const loading = (
    <div className="grid gap-6" aria-label="Loading dashboard" aria-busy="true">
      <Skeleton className="h-[540px] rounded-[20px] md:h-80" />
      <Skeleton className="h-96 rounded-2xl" />
    </div>
  );
  return (
    <Loaded query={query} skeleton={loading}>
      {data => (
        <div className="@container grid gap-5 sm:gap-6">
          <div className="overflow-hidden rounded-[20px] border bg-card">
            <Welcome client={data.client} categories={data.categories} />
            <Activity {...data} />
          </div>
          <DashboardCreators fresh={data.fresh} rising={data.rising} actions={actions} />
          {actions.overlays}
        </div>
      )}
    </Loaded>
  );
}
