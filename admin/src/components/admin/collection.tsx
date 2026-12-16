"use client";

import { useQuery } from "@tanstack/react-query";
import { Chip } from "@/components/badges";
import { Loaded, Meter, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { count, full, when } from "@/lib/format";
import { portalService } from "@/lib/services/portal";

const SERVICES: Record<string, string> = { instagram: "Instagram", youtube: "YouTube", llm: "AI sorting" };
const JOBS: Record<string, string> = { refresh: "Daily numbers", classify: "Monthly AI check", recalculate: "Recalculate" };

export function CollectionStatus() {
  const query = useQuery({ queryKey: ["collection"], queryFn: portalService.collection, refetchInterval: 60_000 });
  return (
    <>
      <PageHeader title="Collection">How many creators each category has, and how the services behind it are doing.</PageHeader>
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            <Stats>
              <Stat label="Added today" value={d.analysts.reduce((n, a) => n + a.addedToday, 0)} note="By all analysts" />
              {d.boards.map((b) => <Stat key={b.platform} label={b.label} value={b.categories.reduce((n, c) => n + c.added, 0)} note={`Of ${full(b.categories.reduce((n, c) => n + c.limit, 0))} wanted`} />)}
              <Stat label="AI spend this month" value={`₹${d.llm.spentInr.toFixed(2)}`} note={`Stops at ₹${full(d.llm.capInr)}`}><Meter label="AI budget used" value={d.llm.spentInr} max={d.llm.capInr} tone={d.llm.spentInr >= d.llm.capInr * 0.8 ? "danger" : "primary"} /></Stat>
            </Stats>
            <Panel title="Category limits" note="Change them in Settings.">
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Category</TableHead>{d.boards.map((b) => <TableHead key={b.platform}>{b.label}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {d.boards[0].categories.map((c, i) => (
                    <TableRow key={c.name}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      {d.boards.map((b) => {
                        const x = b.categories[i];
                        return <TableCell key={b.platform}><span className="flex min-w-40 items-center gap-3"><span className="w-20 font-mono text-small">{x.added}/{x.limit}</span><span className="flex-1"><Meter label={`${c.name}, ${b.label}`} value={x.added} max={x.limit} /></span></span></TableCell>;
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Panel>
            <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.5fr]">
              <Panel title="Services today">
                <Table>
                  <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Service</TableHead><TableHead className="text-right">Calls</TableHead><TableHead className="text-right">Quota units</TableHead><TableHead className="text-right">Errors</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {d.usage.map((u) => (
                      <TableRow key={u.service}>
                        <TableCell className="font-medium">{SERVICES[u.service] ?? u.service}</TableCell>
                        <TableCell className="text-right font-mono text-small">{full(u.calls)}</TableCell>
                        <TableCell className="text-right font-mono text-small">{full(u.units)}</TableCell>
                        <TableCell className="text-right">{u.errors ? <Chip tone="bad">{count(u.errors, "error")}</Chip> : <span className="font-mono text-small">0</span>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Panel>
              <Panel title="Scheduled jobs" note="The last 10 runs.">
                {d.jobs.length ? (
                  <ul className="divide-y border-t">
                    {d.jobs.map((j) => (
                      <li key={j.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                        <span className="min-w-0 flex-1 basis-40"><span className="font-medium">{JOBS[j.job] ?? j.job}</span>{j.note && <span className="block text-small text-muted-foreground">{j.note}</span>}</span>
                        <span className="text-small">{j.done} done{j.failed > 0 && <span className="text-destructive">, {j.failed} failed</span>}</span>
                        <span className="w-32 text-right text-small text-muted-foreground">{j.finishedAt ? when(j.finishedAt) : "Not finished"}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="border-t px-5 py-8 text-center text-body">No job has run yet.</p>}
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
