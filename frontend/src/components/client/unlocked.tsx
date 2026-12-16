"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { LockOpen, Search } from "lucide-react";
import { useSession } from "@/components/app-provider";
import { Avatar } from "@/components/avatar";
import { Contact } from "@/components/client/unlock";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Protected } from "@/components/protected";
import { ShowMore } from "@/components/show-more";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { count, num, rate, when } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import { DEMO_CLIENT_ID } from "@/lib/store";

export function Unlocked() {
  const query = useQuery({ queryKey: ["unlocked"], queryFn: creatorService.unlocked });
  const company = useSession()?.data.clients.find((c) => c.id === DEMO_CLIENT_ID)?.company;
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(12);
  const { openProfile, listMenu, overlays } = useCreatorActions();
  return (
    <>
      <PageHeader title="Unlocked">Every creator you have paid for. They stay unlocked for your account.</PageHeader>
      <Loaded query={query}>
        {(all) => {
          const rows = all.filter((c) => `${c.name} ${c.handle} ${c.category} ${c.city}`.toLowerCase().includes(q.trim().toLowerCase()));
          return (
            <Panel>
              {all.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
                  <p className="font-medium">{count(rows.length, "creator")}</p>
                  <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input aria-label="Search unlocked creators" placeholder="Name, category or city" className="h-9 pl-9 md:text-sm" value={q} onChange={(e) => setQ(e.target.value)} /></div>
                </div>
              )}
              {rows.length ? (
                <Protected label={`${company} ${DEMO_CLIENT_ID}`}>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent"><TableHead>Creator</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Followers</TableHead><TableHead className="text-right">Per reel</TableHead><TableHead>Contact</TableHead><TableHead>Unlocked</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.slice(0, limit).map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>
                            <button onClick={() => openProfile(c.id)} className="focus-ring group flex min-h-11 items-center gap-3 rounded-lg text-left"><Avatar name={c.name} src={c.avatar} /><span><span className="block font-medium group-hover:text-primary">{c.name}</span><span className="block text-small text-muted-foreground">{c.handle}</span></span></button>
                          </TableCell>
                          <TableCell>{c.category}<span className="block text-small text-muted-foreground">{c.city}</span></TableCell>
                          <TableCell className="text-right font-mono text-small">{num(c.followers)}</TableCell>
                          <TableCell className="text-right font-mono text-small">{rate(c)}</TableCell>
                          <TableCell><Contact creator={c} /></TableCell>
                          <TableCell className="text-small text-muted-foreground">{when(c.unlockedAt)}<span className="block">{c.via === "list" ? "Approved list" : "Single unlock"}</span></TableCell>
                          <TableCell className="text-right">{listMenu([c.id])}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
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
