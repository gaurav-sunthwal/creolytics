"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { LockOpen, Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Contact } from "@/components/client/unlock";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Protected } from "@/components/protected";
import { ShowMore } from "@/components/show-more";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { count, num, rate, when } from "@/lib/format";
import { matchesCreator } from "@/lib/dashboard";
import { creatorService } from "@/lib/services/creators";

export function Unlocked() {
  const query = useQuery({ queryKey: ["unlocked"], queryFn: creatorService.unlocked });
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(12);
  const { openProfile, listMenu, overlays } = useCreatorActions();
  return (
    <>
      <PageHeader title="Unlocked creators">Reopen profiles and reveal one contact at a time without spending another credit.</PageHeader>
      <Loaded query={query}>
        {(all) => {
          const rows = all.filter(c => matchesCreator(c, q));
          return (
            <Panel>
              {all.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
                  <p className="font-medium">{count(rows.length, "creator")}</p>
                  <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input aria-label="Search unlocked creators" placeholder="Name, handle, category or city" className="h-9 pl-9 md:text-sm" value={q} onChange={(e) => { setQ(e.target.value); setLimit(12); }} /></div>
                </div>
              )}
              {rows.length ? (
                <Protected>
                  <ul className="@container divide-y">
                    {rows.slice(0, limit).map(c => (
                      <li key={c.id} className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-4 px-4 py-4 @3xl:grid-cols-[minmax(0,1fr)_9rem_minmax(10rem,1fr)_auto] @3xl:px-5">
                        <button onClick={() => openProfile(c.id)} className="focus-ring group flex min-w-0 items-center gap-3 rounded-lg text-left">
                          <Avatar name={c.name} src={c.avatar} />
                          <span className="min-w-0">
                            <span className="block truncate font-medium group-hover:text-primary">{c.name}</span>
                            <span className="block truncate text-small text-body">{[c.handle, c.category, c.city].filter(Boolean).join(" / ")}</span>
                            <span className="block text-xs text-muted-foreground">{c.via === "list" ? "Approved list" : "Unlocked"} on {when(c.unlockedAt)}</span>
                          </span>
                        </button>
                        <div className="text-small @max-3xl:col-span-2 @max-3xl:flex @max-3xl:flex-wrap @max-3xl:gap-3">
                          <span className="block font-medium">{rate(c)} {!!c.ratePerReel && (c.platform === "youtube" ? "per video" : "per reel")}</span>
                          <span className="text-body">{num(c.followers)} {c.platform === "youtube" ? "subscribers" : "followers"}</span>
                        </div>
                        <Contact creator={c} className="min-w-0 [overflow-wrap:anywhere] @max-3xl:col-span-2 @max-3xl:[&>div]:flex @max-3xl:[&>div]:flex-wrap @max-3xl:[&>div]:gap-3" />
                        <div className="justify-self-end @max-3xl:col-start-2 @max-3xl:row-start-1">{listMenu([c.id])}</div>
                      </li>
                    ))}
                  </ul>
                </Protected>
              ) : all.length ? (
                <Empty icon={Search} title="No matches">Try another name, category or city.</Empty>
              ) : (
                <Empty icon={LockOpen} title="Nothing unlocked yet" action={<Button asChild variant="outline"><Link href="/app/discover">Find creators</Link></Button>}>Unlock a creator in Discover to keep their contact details here.</Empty>
              )}
              <ShowMore shown={limit} total={rows.length} onMore={() => setLimit(limit + 12)} />
            </Panel>
          );
        }}
      </Loaded>
      {overlays}
    </>
  );
}
