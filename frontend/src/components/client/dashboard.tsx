"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Search, Sparkles, TrendingUp } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Chip, QualityBadge } from "@/components/badges";
import { CreatorCard } from "@/components/client/creator-card";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Empty, Loaded, Meter, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { num, pct, rate } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";

export function ClientDashboard() {
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: creatorService.dashboard });
  const { unlock, unlockingId, openProfile, listMenu, overlays } = useCreatorActions();
  return (
    <>
      <Loaded query={query}>
        {(d) => (
          <>
            <PageHeader title={`Welcome back, ${d.client.company}`} actions={<><Button asChild variant="outline"><Link href="/app/discover"><Search /> Find creators</Link></Button><Button asChild><Link href="/app/plan"><Sparkles /> Plan a campaign</Link></Button></>}>
              {d.categories.length ? `You unlock mostly ${new Intl.ListFormat("en-IN").format(d.categories.slice(0, 3)).toLowerCase()} creators.` : "Start with your budget, and we suggest who to work with."}
            </PageHeader>
            <Stats>
              <Stat label="Credits left" value={d.client.credits}><Meter label="Credits left" value={d.client.credits} max={Math.max(d.planCredits, d.client.credits)} /></Stat>
              <Stat label="Unlocked this month" value={d.unlockedThisMonth} note={<Link href="/app/unlocked" className="text-primary hover:underline">See them all</Link>} />
              <Stat label="Active shortlists" value={d.lists} note={<Link href="/app/shortlists" className="text-primary hover:underline">Open shortlists</Link>} />
              <Stat label="Pending requests" value={d.pending} note={d.pending ? "With our team now" : "Nothing waiting"} />
            </Stats>
            <Panel title="Look up any profile" note="Public numbers from Instagram, YouTube and X. No credits used." className="mb-5"><ProfileSearch base="/app/lookup" className="p-5 pt-1" /></Panel>

            <div className="grid items-start gap-5 xl:grid-cols-[1fr_380px]">
              <section>
                <div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg">New this week</h2><Link href="/app/discover?sort=newest" className="focus-ring rounded text-small font-medium text-primary hover:underline">See all {d.fresh.length} new</Link></div>
                {d.fresh.length ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {d.fresh.slice(0, 4).map((c) => <CreatorCard key={c.id} creator={c} onOpen={openProfile} onUnlock={unlock} busy={unlockingId === c.id}>{listMenu([c.id])}</CreatorCard>)}
                  </div>
                ) : (
                  <Panel><Empty title="No new creators this week">New records appear here as soon as they are checked.</Empty></Panel>
                )}
              </section>
              <Panel title="Rising creators" note="Growing fast, and still affordable" actions={<TrendingUp className="size-5 text-primary" strokeWidth={1.75} />}>
                <ul className="divide-y border-t">
                  {d.rising.map((c) => (
                    <li key={c.id}>
                      <button onClick={() => openProfile(c.id)} className="focus-ring flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-subtle">
                        <Avatar name={c.name} src={c.avatar} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{c.name}</span>
                          <span className="block truncate text-small text-muted-foreground">{c.category}, {num(c.followers)} followers</span>
                        </span>
                        <span className="text-right"><Chip tone="good">+{pct(c.followerGrowth30d)}</Chip><span className="mt-1 block font-mono text-xs text-muted-foreground">{rate(c)}</span></span>
                        <span className="max-sm:hidden"><QualityBadge score={c.qualityScore} /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </>
        )}
      </Loaded>
      {overlays}
    </>
  );
}
