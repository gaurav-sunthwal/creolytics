"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Inbox, Plus, RefreshCw } from "lucide-react";
import { EntriesTable, LockedNote } from "@/components/analyst/entries-table";
import { Columns } from "@/components/charts";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Empty, Loaded, Meter, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { demoUsers } from "@/config/site";
import { count } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";

export function AnalystDashboard() {
  const query = useQuery({ queryKey: ["analyst-dashboard"], queryFn: analystService.dashboard });
  return (
    <>
      <PageHeader title={`Hello, ${demoUsers.analyst.name.split(" ")[0]}`} actions={<Button asChild><Link href="/analyst/add"><Plus /> Add creator</Link></Button>}>
        Follow each creator you add until an admin has checked it.
      </PageHeader>
      <Loaded query={query}>
        {(d) => {
          const left = d.target - d.week;
          return (
            <div className="space-y-5">
              <Stats>
                <Stat label="Added today" value={d.today} note={`${d.week} in the last 7 days`} />
                <Stat label="Approved" value={d.approved} note={`${d.rejected} rejected`} />
                <Stat label="My quality score" value={d.score ?? "No data"} suffix="%" note="Checked entries an admin accepted" />
                <Stat label="Weekly target" value={`${d.week} of ${d.target}`} note={left > 0 ? `${left} to go` : "Target reached"}><Meter label="Weekly target" value={d.week} max={d.target} /></Stat>
              </Stats>
              <Panel title="Look up any profile" note="Check the public numbers before you message a creator."><ProfileSearch base="/analyst/lookup" className="p-5 pt-1" /></Panel>
              {d.due > 0 && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-5 py-4">
                  <RefreshCw className="size-5 text-primary" strokeWidth={1.75} /><p className="flex-1 basis-60"><span className="font-medium">{count(d.due, "creator")} to re-verify.</span> <span className="text-body">Rates and contacts go out of date, so check them with the creator again.</span></p>
                  <Button asChild size="sm" variant="outline"><Link href="/analyst/reverify">Open queue</Link></Button>
                </div>
              )}
              <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
                <Panel title="Waiting" note="Clients can't see these until an admin approves them.">
                  {d.waiting.length ? <div className="border-t"><EntriesTable rows={d.waiting} /></div> : <Empty icon={Inbox} title="Nothing is waiting">Creators you add show up here until they are checked.</Empty>}
                </Panel>
                <Panel title="Entries per day" note="Last 14 days"><Columns name="Entries" rows={d.perDay.map((x) => ({ label: x.day, value: x.count }))} /></Panel>
              </div>
            </div>
          );
        }}
      </Loaded>
      <div className="mt-5"><LockedNote /></div>
    </>
  );
}
