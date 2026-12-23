"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronRight, PencilLine, Plus } from "lucide-react";
import { QuotaBoard } from "@/components/analyst/quota-board";
import { Columns } from "@/components/charts";
import { Bands, Loaded, Meter, PageHeader, Panel } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { count, full } from "@/lib/format";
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
              <Link href="/analyst/changes" className="focus-ring flex items-center gap-3 rounded-xl bg-primary px-5 py-4 text-sm text-white transition-colors hover:bg-primary-hover">
                <PencilLine aria-hidden className="size-5 shrink-0" />
                <span className="min-w-0 flex-1">{count(d.needsChanges, "creator")} sent back to you. Fix what the admin marked and send {d.needsChanges === 1 ? "it" : "them"} again.</span>
                <span className="font-medium max-sm:sr-only">Review</span><ChevronRight aria-hidden className="size-4 shrink-0" />
              </Link>
            )}
            <div className="grid gap-5 *:min-w-0 xl:grid-cols-[1fr_1.6fr]">
              <Panel title="Today">
                <div className="px-5 pb-5">
                  <p className="display text-5xl leading-none tabular-nums">{full(d.today.added)} <span className="text-lg tracking-normal text-body">of {full(d.target.daily)} added</span></p>
                  <div className="mt-4"><Meter label="Daily target" value={d.today.added} max={Math.max(d.target.daily, 1)} /></div>
                  <p className="mt-3 text-sm text-body">{d.today.added >= d.target.daily ? "You reached today’s target." : `${full(d.target.daily - d.today.added)} more to reach today’s target.`}</p>
                </div>
                <dl className="mx-5 divide-y border-t pb-2">
                  {([["Awaiting review", d.today.needsCheck], ["Already in database", d.today.duplicates], ["Refused", d.today.refused]] as const).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 py-2.5"><dt className="text-sm text-body">{k}</dt><dd className="font-mono tabular-nums">{full(v)}</dd></div>
                  ))}
                </dl>
              </Panel>
              <Panel title="Added per day" note="Last 14 days" actions={
                <div className="w-44"><p className="mb-1.5 text-small text-body">{full(d.month.added)} of {full(d.target.monthly)} this month</p><Meter label="Monthly target" value={d.month.added} max={Math.max(d.target.monthly, 1)} /></div>
              }><Columns name="Added" height={230} rows={d.perDay.map((x) => ({ label: x.day, value: x.count }))} /></Panel>
            </div>
            <Panel title="Your creators" note={d.approvalRate === null ? "None reviewed yet" : `${d.approvalRate}% of your reviewed creators were approved`} actions={<Link href="/analyst/entries" className="focus-ring rounded text-small font-medium text-primary underline-offset-4 hover:underline">All my creators</Link>}>
              <div className="px-5 pt-1 pb-6">
                <Bands parts={[{ label: "Live", value: d.live }, { label: "Waiting for the admin", value: d.waiting }, { label: "Sent back to you", value: d.needsChanges }, { label: "Rejected", value: d.rejected }]} />
              </div>
            </Panel>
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
