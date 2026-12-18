"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BadgeCheck, CalendarCheck, CalendarDays, PencilLine, Percent, Plus } from "lucide-react";
import { QuotaBoard } from "@/components/analyst/quota-board";
import { Columns } from "@/components/charts";
import { Loaded, Meter, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { count } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";

export function AnalystDashboard() {
  const query = useQuery({ queryKey: ["analyst-dashboard"], queryFn: analystService.dashboard });
  const [platform, setPlatform] = useState("instagram");
  const board = useQuery({ queryKey: ["analyst-board", platform], queryFn: () => analystService.board(platform), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title="Your progress" actions={<Button asChild><Link href="/analyst/add"><Plus /> Add creator</Link></Button>}>Track your entries, approvals and collection targets.</PageHeader>
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            {d.needsChanges > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-5 py-4">
                <PencilLine className="size-5 text-primary" strokeWidth={1.75} />
                <p className="flex-1 basis-60"><span className="font-medium">{count(d.needsChanges, "creator")} sent back to you.</span> <span className="text-body">Fix what the admin marked and send it again.</span></p>
                <Button asChild size="sm" variant="outline"><Link href="/analyst/changes">Review changes</Link></Button>
              </div>
            )}
            <Stats>
              <Stat featured icon={CalendarCheck} label="Added today" value={d.today.added} note={`Target ${d.target.daily}`}><Meter label="Daily target" value={d.today.added} max={Math.max(d.target.daily, 1)} /></Stat>
              <Stat icon={CalendarDays} label="Added this month" value={d.month.added} note={`Target ${d.target.monthly}`}><Meter label="Monthly target" value={d.month.added} max={Math.max(d.target.monthly, 1)} /></Stat>
              <Stat icon={BadgeCheck} label="Live" value={d.live} note={`${d.waiting} waiting for the admin, ${d.rejected} rejected`} />
              <Stat icon={Percent} label="Approval rate" value={d.approvalRate ?? "No data"} suffix={d.approvalRate === null ? undefined : "%"} note="Of reviewed entries" />
            </Stats>
            <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
              <Panel title="Added per day" note="Last 14 days"><Columns name="Added" rows={d.perDay.map((x) => ({ label: x.day, value: x.count }))} /></Panel>
              <Panel title="Today’s entries">
                <dl className="mx-5 divide-y border-t pb-3">
                  {([["Added", d.today.added], ["Awaiting review", d.today.needsCheck], ["Already in database", d.today.duplicates], ["Refused", d.today.refused]] as const).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 py-3"><dt className="text-sm text-body">{k}</dt><dd className="text-lg font-medium tabular-nums">{v}</dd></div>
                  ))}
                </dl>
              </Panel>
            </div>
            {board.data && (
              <div className="space-y-3">
                <Segmented label="Platform" value={platform} options={board.data.platforms.map((p) => ({ value: p.id, label: p.label }))} onChange={setPlatform} />
                <QuotaBoard board={board.data} platform={platform} />
              </div>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}
