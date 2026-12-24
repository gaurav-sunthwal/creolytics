"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, Coins, MoreHorizontal, PauseCircle, RotateCcw } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Chip, Flag } from "@/components/badges";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAction } from "@/hooks/use-action";
import { ago, count, full } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import type { Client } from "@/types";

const STATUS = { active: null, limited: <Chip tone="warn" icon={PauseCircle}>Unlocks paused</Chip>, suspended: <Chip tone="bad" icon={Ban}>Suspended</Chip> };

export function Clients() {
  const query = useQuery({ queryKey: ["clients"], queryFn: adminService.clients });
  const [credit, setCredit] = useState<Client>();
  const [suspend, setSuspend] = useState<Client>();
  const change = useAction(adminService.setClientStatus, (_, __, status) => ({ active: "Client restored", limited: "Unlocks paused for this client", suspended: "Client suspended" })[status]);
  return (
    <>
      <PageHeader title="Clients">An account is flagged when it makes {query.data?.[0]?.flagAt ?? 25} or more unlocks within 1 hour.</PageHeader>
      <Loaded query={query}>
        {(rows) => (
          <Panel>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent"><TableHead>Client</TableHead><TableHead>Plan</TableHead><TableHead>Role</TableHead><TableHead>Activity</TableHead><TableHead className="text-right">Credits left</TableHead><TableHead className="text-right">Unlocks</TableHead><TableHead className="text-right">Seats</TableHead><TableHead>Last active</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={c.company} /><span><span className="block font-medium">{c.company}</span><span className="font-mono text-xs text-muted-foreground">{c.id}</span></span></span></TableCell>
                    <TableCell>{c.plan}<span className="block text-small text-muted-foreground">{c.type}</span></TableCell>
                    <TableCell>{c.jobRole ?? <span className="text-small text-muted-foreground">{c.needsSetup ? "Hasn't finished signing up" : "Not asked"}</span>}</TableCell>
                    <TableCell><span className="flex flex-wrap gap-1.5">{c.flagged && <Flag unlocks={c.peak} />}{STATUS[c.status]}{!c.flagged && c.status === "active" && <span className="text-small text-muted-foreground">Normal</span>}</span></TableCell>
                    <TableCell className="text-right font-mono text-small">{full(c.credits)}</TableCell>
                    <TableCell className="text-right font-mono text-small">{c.unlocks}</TableCell>
                    <TableCell className="text-right font-mono text-small">{c.seatsUsed} / {c.seats}</TableCell>
                    <TableCell className="text-small text-muted-foreground">{ago(c.lastActiveAt)}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Options for ${c.company}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 p-1.5">
                          <DropdownMenuItem className="py-2" onSelect={() => setCredit(c)}><Coins /> Add credits</DropdownMenuItem>
                          {c.status !== "active" && <DropdownMenuItem className="py-2" onSelect={() => change.run([c.id, "active"])}><RotateCcw /> Restore access</DropdownMenuItem>}
                          {c.status === "active" && <DropdownMenuItem className="py-2" onSelect={() => change.run([c.id, "limited"])}><PauseCircle /> Pause unlocks</DropdownMenuItem>}
                          {c.status !== "suspended" && <DropdownMenuItem className="py-2" variant="destructive" onSelect={() => setSuspend(c)}><Ban /> Suspend</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        )}
      </Loaded>
      {credit && <CreditDialog client={credit} onClose={() => setCredit(undefined)} />}
      {suspend && (
        <Dialog open onOpenChange={(o) => !o && setSuspend(undefined)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Suspend {suspend.company}?</DialogTitle><DialogDescription>They can&apos;t unlock creators or request lists until you restore access. Nothing is deleted.</DialogDescription></DialogHeader>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setSuspend(undefined)}>Cancel</Button><Button variant="destructive" loading={change.busy} onClick={() => change.run([suspend.id, "suspended"], () => setSuspend(undefined))}>Suspend client</Button></div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function CreditDialog({ client, onClose }: { client: Client; onClose: () => void }) {
  const [credits, setCredits] = useState("25");
  const n = Number(credits);
  const valid = Number.isInteger(n) && n > 0 && n <= 10_000;
  const add = useAction(adminService.addCredits, (_, __, added) => `${count(added, "credit")} added to ${client.company}`);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add credits to {client.company}</DialogTitle><DialogDescription>They have {full(client.credits)} now. This is written to the audit log.</DialogDescription></DialogHeader>
        <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (valid) add.run([client.id, n], onClose); }}>
          <Field id="credits" label="Credits" error={credits && !valid ? "Enter a whole number from 1 to 10,000." : undefined}><Input id="credits" type="number" autoFocus min={1} max={10000} value={credits} aria-invalid={!valid} onChange={(e) => setCredits(e.target.value)} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={add.busy} disabled={!valid}>Add credits</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
