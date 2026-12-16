"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import Link from "next/link";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAction } from "@/hooks/use-action";
import { day } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";
import { STAGES, type LeadStage } from "@/types/portal";

export function Leads() {
  const query = useQuery({ queryKey: ["leads"], queryFn: analystService.leads });
  const [handle, setHandle] = useState("");
  const claim = useAction(analystService.claim, (l) => `@${l.handle} is yours for 7 days`);
  const move = useAction(analystService.updateLead);
  return (
    <>
      <PageHeader title="Leads">Creators you are working on. Claiming a handle locks it from other analysts for 7 days; any update renews it.</PageHeader>
      <Panel className="mb-5">
        <form className="flex flex-wrap gap-3 p-5" onSubmit={(e) => { e.preventDefault(); claim.run([handle], () => setHandle("")); }}>
          <Input aria-label="Instagram link or handle" className="max-w-md flex-1" placeholder="https://www.instagram.com/name" value={handle} onChange={(e) => setHandle(e.target.value)} />
          <Button type="submit" loading={claim.busy} disabled={!handle.trim()}>Claim</Button>
        </form>
      </Panel>
      <Loaded query={query}>
        {(leads) => (
          <Panel>
            {leads.length ? (
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Handle</TableHead><TableHead>Stage</TableHead><TableHead>Claimed until</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
                <TableBody>
                  {leads.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="font-medium">@{l.handle}</TableCell>
                      <TableCell>
                        <select aria-label={`Stage for @${l.handle}`} className="focus-ring h-9 rounded-lg border bg-card px-2 text-sm" value={l.stage} onChange={(e) => move.run([l.id, { stage: e.target.value as LeadStage }])}>
                          {STAGES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                        </select>
                      </TableCell>
                      <TableCell className="text-small text-muted-foreground">{day(l.claimedUntil)}</TableCell>
                      <TableCell className="text-right">{l.stage !== "submitted" && <Button asChild size="sm" variant="outline"><Link href={`/analyst/add`}>Add creator</Link></Button>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <Empty icon={Inbox} title="No leads yet">Claim a handle to keep it for yourself while you work on it.</Empty>}
          </Panel>
        )}
      </Loaded>
    </>
  );
}
