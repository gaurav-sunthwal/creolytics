"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Inbox, Plus } from "lucide-react";
import { EntriesTable, LockedNote } from "@/components/analyst/entries-table";
import { FilterPill } from "@/components/filter-pill";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { ShowMore } from "@/components/show-more";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { count } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";

const STATUSES = [
  { value: "pending", label: "Submitted" }, { value: "review", label: "In review" }, { value: "changes", label: "Needs changes" },
  { value: "live", label: "Live" }, { value: "rejected", label: "Rejected" }, { value: "inactive", label: "Archived" },
];

/** My entries; with `only="changes"` it is the Needs changes screen. */
export function Entries({ only }: { only?: "changes" }) {
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const query = useQuery({ queryKey: ["entries", only ?? status], queryFn: () => analystService.entries(only ?? (status || undefined)) });
  const [limit, setLimit] = useState(25);
  return (
    <>
      <PageHeader title={only ? "Needs changes" : "My creators"} actions={<Button asChild><Link href="/analyst/add"><Plus /> Add creator</Link></Button>}>
        {only ? "Creators an admin sent back, with a comment on what to fix." : "Only creators you added."}
      </PageHeader>
      <Loaded query={query}>
        {(all) => {
          const rows = all.filter((c) => `${c.name} ${c.handle} ${c.category} ${c.city}`.toLowerCase().includes(q.trim().toLowerCase().replace(/^@/, "")));
          return (
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3"><p className="font-medium">{count(rows.length, "creator")}</p><span className="flex flex-wrap items-center justify-end gap-2"><Input aria-label="Search your creators" placeholder="Name, category or city" className="h-9 w-56 md:text-sm" value={q} onChange={(e) => setQ(e.target.value)} />{!only && <FilterPill label="Status" value={status} options={STATUSES} onChange={setStatus} />}</span></div>
            {rows.length ? <EntriesTable rows={rows.slice(0, limit)} /> : <Empty icon={Inbox} title={only ? "Nothing to fix" : "No creators"}>{only ? "Creators sent back to you show up here." : "Add a creator to see it here."}</Empty>}
            <ShowMore shown={limit} total={rows.length} onMore={() => setLimit(limit + 25)} />
          </Panel>
          );
        }}
      </Loaded>
      <div className="mt-5"><LockedNote /></div>
    </>
  );
}
