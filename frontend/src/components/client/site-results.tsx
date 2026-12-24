"use client";

import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { CreatorTable } from "@/components/client/creator-table";
import { liveQuery, SiteDrawer } from "@/components/client/site-profile";
import { PlatformIcon } from "@/components/marketing/platform-icon";
import { Empty, Loaded, Panel, TableSkeleton } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { ShowMore } from "@/components/show-more";
import { findOnSite } from "@/lib/api";
import { siteQuery } from "@/lib/search";
import { parseCount, PLATFORMS, type Account } from "@/lib/social";
import type { ClientCreator, Filters } from "@/types";

const SITES = ["instagram", "youtube", "linkedin"] as const;
const PAGE = 12;
const size = (a: Account) => parseCount(a.followers ?? undefined);

/** Creators for the same search on the sites themselves, whether or not they are in our database. A site is searched only when its tab is open. */
export function SiteResults({ f, byFollowers, shown, onOpenOurs }: { f: Filters; byFollowers: boolean; shown: ClientCreator[]; onOpenOurs: (creatorId: string) => void }) {
  const [tab, setTab] = useState<(typeof SITES)[number]>("instagram");
  const site = f.platform || tab;
  const q = siteQuery(f, site);
  const query = useQuery({ queryKey: ["site", site, q], queryFn: () => findOnSite(site, q), enabled: !!q, staleTime: 86_400_000, retry: false });
  if (!q) return null;

  const { label } = PLATFORMS[site];
  const known = new Set(shown.filter((c) => c.platform === site).map((c) => c.handle.replace(/^@/, "").toLowerCase()));
  return (
    <Panel className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <h2 className="font-medium">More on {label}</h2>
        {!f.platform && <Segmented label="Site" value={tab} onChange={setTab} options={SITES.map((s) => ({ value: s, label: <><PlatformIcon platform={s} className="size-4" /> <span className="max-sm:sr-only">{PLATFORMS[s].label}</span></>, name: PLATFORMS[s].label }))} />}
      </div>
      <Loaded query={query} skeleton={<TableSkeleton rows={5} />}>
        {(all) => {
          const accounts = all.filter((a) => {
            const n = size(a); // An account whose size the site didn't say stays in.
            return !known.has(a.handle.toLowerCase()) && (n === null || ((f.minFollowers === null || n >= f.minFollowers) && (f.maxFollowers === null || n <= f.maxFollowers)));
          });
          if (byFollowers) accounts.sort((a, b) => (size(b) ?? -1) - (size(a) ?? -1));
          return accounts.length ? <Found key={`${site} ${q}`} accounts={accounts} onOpenOurs={onOpenOurs} /> : <Empty icon={SearchX} title={`Nobody found on ${label}`}>Try fewer words or another site.</Empty>;
        }}
      </Loaded>
    </Panel>
  );
}

/** What the search said about someone, until their own numbers arrive. */
const unread = (a: Account): ClientCreator => ({
  id: `live:${a.platform}:${a.handle}`, name: a.name, handle: `@${a.handle}`, platform: a.platform, category: "", city: "", tier: "" as ClientCreator["tier"], languages: [], gender: "" as ClientCreator["gender"], followers: size(a) ?? 0, posts: 0,
  avgReelViews: null, engagementRate: null, fakeFollowerPct: null, qualityScore: null, followerGrowth30d: null, ratePerReel: null, ratePerStory: null,
  verifiedBy: "", lastVerifiedAt: 0, addedAt: 0, status: "live", isRising: false, recentPosts: [], unlocked: false,
});

function Found({ accounts, onOpenOurs }: { accounts: Account[]; onOpenOurs: (creatorId: string) => void }) {
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<Account>();
  const list = accounts.slice(0, limit);
  // Each site allows only so many readings an hour, so people further down wait for "Show more".
  const readings = useQueries({ queries: list.map(liveQuery) });
  const rows = list.map((a, i) => ({ a, c: readings[i].data?.creator ?? unread(a), state: readings[i].data ? "read" as const : readings[i].isLoading ? "reading" as const : "unread" as const }));
  const pick = (id: string) => {
    const row = rows.find((r) => r.c.id === id);
    if (row && id.startsWith("live:")) setOpen(row.a);
    else onOpenOurs(id);
  };
  return (
    <>
      {accounts[0].platform === "linkedin" ? (
        <ul className="grid gap-x-8 px-5 pb-2 md:grid-cols-2">
          {list.map((a) => (
            <li key={a.handle} className="-mt-px border-t">
              <button onClick={() => setOpen(a)} className="focus-ring group flex w-full items-center gap-3 rounded-lg py-3 text-left">
                <Avatar name={a.name} />
                <span className="min-w-0"><span className="block truncate font-medium group-hover:text-primary">{a.name}</span><span className="block truncate text-small text-body">{a.about ?? `@${a.handle}`}</span></span>
              </button>
            </li>
          ))}
        </ul>
      ) : <CreatorTable creators={rows.map((r) => r.c)} onOpen={pick} onUnlock={pick} found={(id) => rows.find((r) => r.c.id === id)!.state} />}
      <ShowMore shown={list.length} total={accounts.length} onMore={() => setLimit(limit + PAGE)} />
      {open && <SiteDrawer key={open.handle} account={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
