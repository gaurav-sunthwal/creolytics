"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Building2, ClipboardCheck, Coins, IndianRupee, UsersRound } from "lucide-react";
import { Flag } from "@/components/badges";
import { Bars, Columns, Trend } from "@/components/charts";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { ago, inr, inrShort } from "@/lib/format";
import { adminService } from "@/lib/services/admin";

export function Overview() {
  const query = useQuery({ queryKey: ["overview"], queryFn: adminService.overview });
  return (
    <>
      <PageHeader title="Operations overview" actions={<Button asChild><Link href="/admin/approvals"><ClipboardCheck /> Review approvals</Link></Button>}>Monitor reviews, client activity and revenue.</PageHeader>
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            <Stats>
              <Stat featured icon={UsersRound} label="Creators" value={d.total} note={`${d.live} live, ${d.pending} pending`} />
              <Stat icon={Building2} label="Clients" value={d.clients} note={`${d.pendingLists} list requests waiting`} />
              <Stat icon={IndianRupee} label="Monthly revenue" value={inrShort(d.revenue.at(-1)?.value ?? 0)} note="Paid online this month" />
              <Stat icon={Coins} label="Credits spent" value={d.creditsSpent} note="This billing cycle" />
            </Stats>
            <Panel title="Profile lookup" className="mb-5 xl:grid xl:grid-cols-[300px_1fr] xl:items-center" note="Compare an entry with the creator's public page."><ProfileSearch base="/admin/lookup" className="p-5 pt-1 xl:pt-5 max-[420px]:[&_button[role=combobox]]:w-full" /></Panel>
            {d.flagged.map((c) => (
              <div key={c.id} role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-5 py-4">
                <p className="flex flex-1 basis-60 flex-wrap items-center gap-2"><span className="font-medium">{c.company}</span> <Flag unlocks={c.peak} /></p>
                <Button asChild size="sm" variant="outline"><Link href="/admin/clients">Review client</Link></Button>
              </div>
            ))}
            <div className="grid gap-5 *:min-w-0 xl:grid-cols-2">
              <Panel title="Unlocks per day" note="Last 14 days"><Columns name="Unlocks" height={230} rows={d.unlocks.map((u) => ({ label: u.day, value: u.count }))} /></Panel>
              <Panel title="Monthly revenue" note="Last 6 months"><Trend name="Revenue" height={230} format={inrShort} rows={d.revenue.map((r) => ({ label: r.month, value: r.value }))} /></Panel>
              <Panel title="Live creators by category"><Bars name="Live creators" rows={d.byCategory.map((c) => ({ label: c.name, value: c.count }))} /></Panel>
              <div className="space-y-5">
                <Panel title="New clients per month" note="Last 6 months"><Columns name="Signups" height={150} rows={d.signups.map((r) => ({ label: r.month, value: r.value }))} /></Panel>
                <Panel title="Latest activity" actions={<Link href="/admin/audit" className="focus-ring rounded text-small font-medium text-primary hover:underline">Audit log</Link>}>
                  <ul className="divide-y border-t">
                    {!d.recent.length && <li className="px-5 py-6 text-sm text-body">No recent activity.</li>}
                    {d.recent.slice(0, 4).map((e) => <li key={e.id} className="flex items-baseline justify-between gap-4 px-5 py-2.5 text-small"><span className="min-w-0 truncate"><span className="font-medium">{e.actor}</span> <span className="text-body">{e.action.toLowerCase()}, {e.detail}</span></span><span className="shrink-0 text-muted-foreground">{ago(e.at)}</span></li>)}
                  </ul>
                </Panel>
              </div>
            </div>
            <p className="sr-only">Revenue this month: {inr(d.revenue.at(-1)?.value ?? 0)}</p>
          </div>
        )}
      </Loaded>
    </>
  );
}
