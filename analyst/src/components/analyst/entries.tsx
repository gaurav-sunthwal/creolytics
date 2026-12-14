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
import { count } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";

const STATUSES = [{ value: "pending", label: "Pending" }, { value: "changes", label: "Changes requested" }, { value: "live", label: "Live" }, { value: "rejected", label: "Rejected" }];

export function Entries() {
  const query = useQuery({ queryKey: ["entries"], queryFn: analystService.entries });
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(12);
  return (
    <>
      <PageHeader title="My entries" actions={<Button asChild><Link href="/analyst/add"><Plus /> Add creator</Link></Button>}>Only creators you added. Other analysts&apos; entries aren&apos;t shown.</PageHeader>
      <Loaded query={query}>
        {(all) => {
          const rows = all.filter((c) => !status || c.status === status);
          return (
            <Panel>
              <div className="flex items-center justify-between gap-3 border-b px-5 py-3"><p className="font-medium">{count(rows.length, "entry", "entries")}</p><FilterPill label="Status" value={status} options={STATUSES} onChange={setStatus} /></div>
              {rows.length ? <EntriesTable rows={rows.slice(0, limit)} /> : <Empty icon={Inbox} title={all.length ? "No entries with this status" : "No entries yet"}>{all.length ? "Choose another status." : "Add your first creator to see it here."}</Empty>}
              <ShowMore shown={limit} total={rows.length} onMore={() => setLimit(limit + 12)} />
            </Panel>
          );
        }}
      </Loaded>
      <div className="mt-5"><LockedNote /></div>
    </>
  );
}
