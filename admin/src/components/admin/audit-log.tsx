"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Download, LockOpen, PencilLine, Plus, Search, SearchX, Send, Settings, X, type LucideIcon } from "lucide-react";
import { FilterPill } from "@/components/filter-pill";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { ShowMore } from "@/components/show-more";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { demoUsers } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { toCsv } from "@/lib/csv";
import { count, day } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import { cn } from "@/lib/utils";
import type { AuditEvent } from "@/types";

const PAGE = 30;
const ROLES: Record<AuditEvent["role"], string> = { client: demoUsers.client.title, analyst: demoUsers.analyst.title, admin: demoUsers.admin.title, creator: "Creator", system: "System" };
const PERIODS = [{ value: "1", label: "Last 24 hours" }, { value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }];
const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });

function look(action: string): [LucideIcon, string] {
  if (/reject|suspend|deactivat|delet|remov|paused|report/i.test(action)) return [X, "bg-destructive-soft text-destructive"];
  if (/requested/i.test(action)) return [Send, "bg-warning-soft text-warning"];
  if (/approved|restored|reactivated|re-verified/i.test(action)) return [Check, "bg-success-soft text-success"];
  if (/unlock/i.test(action)) return [LockOpen, "bg-secondary text-primary"];
  if (/settings|exported/i.test(action)) return [Settings, "bg-muted text-body"];
  if (/added|created|invited|bought|saved/i.test(action)) return [Plus, "bg-muted text-body"];
  return [PencilLine, "bg-muted text-body"];
}

export function AuditLog() {
  const query = useQuery({ queryKey: ["audit"], queryFn: adminService.audit });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: adminService.settings });
  const [f, setF] = useState({ q: "", role: "", action: "", days: "" });
  const [limit, setLimit] = useState(PAGE);
  // Read once when the filter changes, so rows don't drop out while someone is reading.
  const [since, setSince] = useState(0);
  const log = useAction(adminService.logExport, () => "Audit log exported");
  const set = (patch: Partial<typeof f>) => {
    const next = { ...f, ...patch };
    setF(next);
    setSince(next.days ? Date.now() - Number(next.days) * 86_400_000 : 0);
    setLimit(PAGE);
  };
  const all = query.data ?? [];
  const q = f.q.trim().toLowerCase();
  const rows = all.filter((e) => e.at >= since && (!f.role || e.role === f.role) && (!f.action || e.action === f.action) && `${e.actor} ${e.detail} ${e.ip}`.toLowerCase().includes(q));
  const canExport = settings?.permissions["Export the audit log"]?.admin ?? true;

  function download() {
    const csv = toCsv([["Time", "Who", "Role", "Action", "Details", "IP"], ...rows.map((e) => [new Date(e.at).toISOString(), e.actor, ROLES[e.role], e.action, e.detail, e.ip])]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "audit-log.csv" });
    a.click();
    URL.revokeObjectURL(url);
    log.run([rows.length]);
  }

  return (
    <>
      <PageHeader title="Audit log" actions={canExport && <Button variant="outline" disabled={!rows.length} onClick={download}><Download /> Export CSV</Button>}>Who did what, when and from where. Entries can&apos;t be edited or deleted.</PageHeader>
      <Loaded query={query}>
        {() => (
          <Panel>
            <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
              <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input aria-label="Search the log" placeholder="Person, handle or IP" className="h-9 pl-9 md:text-sm" value={f.q} onChange={(e) => set({ q: e.target.value })} /></div>
              <FilterPill label="Role" value={f.role} options={Object.entries(ROLES).map(([value, label]) => ({ value, label }))} onChange={(role) => set({ role })} />
              <FilterPill label="Action" value={f.action} options={[...new Set(all.map((e) => e.action))].sort()} onChange={(action) => set({ action })} />
              <FilterPill label="Any time" value={f.days} options={PERIODS} onChange={(days) => set({ days })} />
              <p className="ml-auto text-small text-muted-foreground" aria-live="polite">{count(rows.length, "event")}</p>
            </div>
            {rows.length ? <Timeline rows={rows.slice(0, limit)} /> : <Empty icon={SearchX} title="No events match">Try another person, action or time.</Empty>}
            <ShowMore shown={limit} total={rows.length} onMore={() => setLimit(limit + PAGE)} />
          </Panel>
        )}
      </Loaded>
    </>
  );
}

function Timeline({ rows }: { rows: AuditEvent[] }) {
  return Object.entries(Object.groupBy(rows, (e) => day(e.at))).map(([date, events]) => (
    <section key={date}>
      <h2 className="border-b bg-subtle px-5 py-2 text-small font-medium tracking-normal text-body">{date}</h2>
      <ol className="divide-y border-b">
        {events!.map((e) => {
          const [Icon, tone] = look(e.action);
          return (
            <li key={e.id} data-testid="audit-row" className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-5 py-2.5 text-sm sm:grid-cols-[4.5rem_auto_1fr_auto]">
              <span className="font-mono text-xs text-muted-foreground max-sm:order-3">{time.format(e.at)}</span>
              <span className={cn("flex size-7 items-center justify-center rounded-full", tone)}><Icon className="size-3.5" /></span>
              <span className="min-w-0"><span className="font-medium">{e.actor}</span> <span className="text-small text-muted-foreground">{ROLES[e.role]}</span><span className="block truncate text-small text-body">{e.action}: {e.detail}</span></span>
              <span className="font-mono text-xs text-muted-foreground max-sm:hidden">{e.ip}</span>
            </li>
          );
        })}
      </ol>
    </section>
  ));
}
