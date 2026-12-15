"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PencilLine, Plus } from "lucide-react";
import { LockedNote } from "@/components/analyst/entries-table";
import { Columns } from "@/components/charts";
import { Loaded, Meter, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { count } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";

export function AnalystDashboard() {
  const query = useQuery({ queryKey: ["analyst-dashboard"], queryFn: analystService.dashboard });
  return (
    <>
      <PageHeader title="Home" actions={<Button asChild><Link href="/analyst/add"><Plus /> Add creator</Link></Button>}>Your own entries only.</PageHeader>
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            {d.needsChanges > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-5 py-4">
                <PencilLine className="size-5 text-primary" strokeWidth={1.75} />
                <p className="flex-1 basis-60"><span className="font-medium">{count(d.needsChanges, "entry", "entries")} sent back to you.</span> <span className="text-body">Fix what the admin marked and submit again.</span></p>
                <Button asChild size="sm" variant="outline"><Link href="/analyst/changes">Open</Link></Button>
              </div>
            )}
            <Stats>
              <Stat label="Submitted today" value={d.today.submitted} note={`${d.today.drafts} drafts started`}><Meter label="Daily target" value={d.today.submitted} max={Math.max(d.target.daily, 1)} /></Stat>
              <Stat label="Submitted this month" value={d.month.submitted} note={`Target ${d.target.monthly}`}><Meter label="Monthly target" value={d.month.submitted} max={Math.max(d.target.monthly, 1)} /></Stat>
              <Stat label="Approved this month" value={d.month.approved} note={`${d.month.sentBack} sent back, ${d.month.rejected} rejected`} />
              <Stat label="Approval rate" value={d.approvalRate ?? "No data"} suffix={d.approvalRate === null ? undefined : "%"} note="Of all your checked entries" />
            </Stats>
            <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
              <Panel title="Submitted per day" note="Last 14 days"><Columns name="Submitted" rows={d.perDay.map((x) => ({ label: x.day, value: x.count }))} /></Panel>
              <Panel title="Today">
                <dl className="grid grid-cols-2 gap-4 p-5 pt-1">
                  {([["Drafts", d.today.drafts], ["Submitted", d.today.submitted], ["Approved", d.today.approved], ["Sent back", d.today.sentBack], ["Rejected", d.today.rejected]] as const).map(([k, v]) => (
                    <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono text-lg font-medium">{v}</dd></div>
                  ))}
                </dl>
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
      <div className="mt-5"><LockedNote /></div>
    </>
  );
}
