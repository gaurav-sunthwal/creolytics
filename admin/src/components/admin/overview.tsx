"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ClipboardCheck } from "lucide-react";
import { Flag } from "@/components/badges";
import { Columns, Trend } from "@/components/charts";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Bands, Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { ago, full, inrShort } from "@/lib/format";
import { adminService } from "@/lib/services/admin";

type Data = Awaited<ReturnType<typeof adminService.overview>>;
const linkClass = "focus-ring rounded text-small font-medium text-primary underline-offset-4 hover:underline";

/** Everything that stops until an admin answers it. */
function Waiting({ d }: { d: Data }) {
  const messages = useQuery({ queryKey: ["messages"], queryFn: adminService.messages });
  const unanswered = messages.data?.filter((m) => !m.done).length ?? 0;
  const rows = [
    { n: d.pending, one: "creator to check", many: "creators to check", href: "/admin/approvals" },
    { n: d.pendingLists, one: "list request from a client", many: "list requests from clients", href: "/admin/approvals" },
    { n: unanswered, one: "website message to answer", many: "website messages to answer", href: "/admin/messages" },
  ].filter((r) => r.n > 0);
  return (
    <Panel title="Waiting for you">
      <ul className="divide-y border-t">
        {rows.map((r) => (
          <li key={r.many}>
            <Link href={r.href} className="focus-ring group flex items-center gap-4 px-5 py-3 transition-colors hover:bg-subtle">
              <span className="display min-w-10 text-3xl leading-tight tabular-nums">{full(r.n)}</span>
              <span className="flex-1 text-body group-hover:text-foreground">{r.n === 1 ? r.one : r.many}</span>
              <ChevronRight aria-hidden className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
        {d.flagged.map((c) => (
          <li key={c.id} role="alert" className="flex flex-wrap items-center gap-3 px-5 py-3">
            <p className="flex flex-1 basis-60 flex-wrap items-center gap-2"><span className="font-medium">{c.company}</span> <Flag unlocks={c.peak} /></p>
            <Button asChild size="sm" variant="outline"><Link href="/admin/clients">Review client</Link></Button>
          </li>
        ))}
        {messages.error && <li className="px-5 py-3 text-body">Website messages didn’t load. <button type="button" className={linkClass} onClick={() => void messages.refetch()}>Try again</button></li>}
        {!rows.length && !d.flagged.length && !messages.error && <li className="px-5 py-6 text-body">Nothing is waiting. New creators and list requests show up here.</li>}
      </ul>
    </Panel>
  );
}

function Categories({ rows }: { rows: Data["byCategory"] }) {
  const most = rows[0]?.count ?? 1; // The API sends the biggest first.
  return (
    <Panel title="Live creators by category">
      {rows.length ? (
        <ul className="grid gap-x-10 px-5 pb-5 sm:grid-cols-2">
          {rows.map((c) => (
            <li key={c.name} className="py-2">
              <p className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate">{c.name || "No category"}</span><span className="font-mono tabular-nums">{full(c.count)}</span></p>
              <span aria-hidden className="mt-1.5 block h-1.5 rounded-full bg-muted"><span className="block h-full animate-bands rounded-full bg-primary" style={{ width: `${(c.count / most) * 100}%` }} /></span>
            </li>
          ))}
        </ul>
      ) : <p className="px-5 pb-5 text-body">No creators are live yet.</p>}
    </Panel>
  );
}

/** Sign-ins are logged with the whole browser name. It is in the audit log for when it matters. */
const withoutBrowser = (detail: string) => detail.replace(/[:,]?\s*Mozilla\/.*$/, "");

export function Overview() {
  const query = useQuery({ queryKey: ["overview"], queryFn: adminService.overview });
  return (
    <>
      <PageHeader title="Overview" actions={<Button asChild><Link href="/admin/approvals"><ClipboardCheck /> Review approvals</Link></Button>}>What needs a decision today, then how the business is doing.</PageHeader>
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid gap-5 *:min-w-0 xl:grid-cols-2">
              <Waiting d={d} />
              <Panel title={`${full(d.total)} creators in the database`} actions={<Link href="/admin/creators" className={linkClass}>All creators</Link>}>
                <div className="px-5 pt-2 pb-6">
                  <Bands parts={[{ label: "Live", value: d.live }, { label: "To check", value: d.pending }, { label: "Not listed", value: d.total - d.live - d.pending }]} />
                  <p className="mt-5 text-small text-muted-foreground">Not listed covers drafts and creators sent back, rejected or archived.</p>
                </div>
              </Panel>
            </div>
            <Stats>
              <Stat label="Revenue this month" value={inrShort(d.revenue.at(-1)?.value ?? 0)} note="Paid online" />
              <Stat label="Clients" value={d.clients} note={`${full(d.signups.at(-1)?.value ?? 0)} joined this month`} />
              <Stat label="Unlocks this week" value={d.unlocks.slice(-7).reduce((n, u) => n + u.count, 0)} note="Last 7 days" />
              <Stat label="Credits spent" value={d.creditsSpent} note="Since launch" />
            </Stats>
            <div className="grid gap-5 *:min-w-0 xl:grid-cols-[1.6fr_1fr]">
              <Panel title="Unlocks per day" note="Last 14 days"><Columns name="Unlocks" height={230} rows={d.unlocks.map((u) => ({ label: u.day, value: u.count }))} /></Panel>
              <Panel title="Revenue" note="Last 6 months"><Trend name="Revenue" height={230} format={inrShort} rows={d.revenue.map((r) => ({ label: r.month, value: r.value }))} /></Panel>
              <Categories rows={d.byCategory} />
              <div className="space-y-5">
                <Panel title="New clients" note="Last 6 months"><Columns name="New clients" height={150} rows={d.signups.map((r) => ({ label: r.month, value: r.value }))} /></Panel>
                <Panel title="Latest activity" actions={<Link href="/admin/audit" className={linkClass}>Audit log</Link>}>
                  <ul className="divide-y border-t">
                    {!d.recent.length && <li className="px-5 py-6 text-sm text-body">No recent activity.</li>}
                    {d.recent.slice(0, 4).map((e) => (
                      <li key={e.id} className="flex items-baseline justify-between gap-4 px-5 py-2.5 text-small">
                        <span className="min-w-0 truncate"><span className="font-medium">{e.actor}</span> <span className="text-body">{[e.action.toLowerCase(), withoutBrowser(e.detail)].filter(Boolean).join(", ")}</span></span>
                        <span className="shrink-0 text-muted-foreground">{ago(e.at)}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>
            </div>
            <Panel title="Look up a profile" className="xl:grid xl:grid-cols-[300px_1fr] xl:items-center" note="Compare an entry with the creator’s public page."><ProfileSearch base="/admin/lookup" className="p-5 pt-1 xl:pt-5 max-[420px]:[&_button[role=combobox]]:w-full" /></Panel>
          </div>
        )}
      </Loaded>
    </>
  );
}
