"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/badges";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAction } from "@/hooks/use-action";
import { adminService } from "@/lib/services/admin";
import { portalService, type AnalystRow } from "@/lib/services/portal";

const schema = z.object({ name: z.string().trim().min(2, "Enter a name."), email: z.email("Enter a valid email address.") });

const REFUSED = [["duplicate", "Duplicate"], ["quota_full", "Category full"], ["below_minimum", "Too few followers"], ["idle", "Not active"], ["not_found", "Private or not found"], ["error", "Service error"]] as const;

export function Analysts() {
  const query = useQuery({ queryKey: ["analysts"], queryFn: adminService.analysts });
  const links = useQuery({ queryKey: ["collection"], queryFn: portalService.collection });
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Row>();
  const suspend = useAction(portalService.suspend, (_, __, on) => (on ? { title: "Analyst suspended", description: "Their open sessions stopped working just now." } : "Analyst restored"));
  return (
    <>
      <PageHeader title="Analysts" actions={<Button onClick={() => setInviting(true)}><UserPlus /> Invite analyst</Button>}>Who adds creators, how much, and how often it passes your check.</PageHeader>
      <Loaded query={query}>
        {(rows) => (
          <Panel>
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Analyst</TableHead><TableHead className="text-right">Entries</TableHead><TableHead className="text-right">Waiting</TableHead><TableHead className="text-right">Approval rate</TableHead><TableHead>Targets</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {(rows as Row[]).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={a.name} /><span><span className="flex items-center gap-2 font-medium">{a.name} {a.status === "invited" && <Chip tone={a.inviteExpired ? "bad" : "warn"}>{a.inviteExpired ? "Invite expired" : "Invited"}</Chip>}{a.status === "suspended" && <Chip tone="bad">Suspended</Chip>}</span><span className="block text-small text-muted-foreground">{a.email}</span></span></span></TableCell>
                    <TableCell className="text-right font-mono text-small">{a.entries}</TableCell>
                    <TableCell className="text-right font-mono text-small">{a.pending}</TableCell>
                    <TableCell className="text-right font-mono text-small">{a.approvalRate === null ? "No data" : `${a.approvalRate}%`}</TableCell>
                    <TableCell className="text-small">{a.targetDaily ?? "—"} a day, {a.targetMonthly ?? "—"} a month{a.niches?.length ? <span className="block text-muted-foreground">{a.niches.join(", ")}</span> : null}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>Targets</Button>
                      {a.status === "invited" ? <Button size="sm" variant="ghost" onClick={() => setInviting(true)}>Re-invite</Button>
                        : <Button size="sm" variant={a.status === "suspended" ? "outline" : "destructive"} loading={suspend.busyWith?.[0] === a.id} onClick={() => suspend.run([a.id, a.status !== "suspended"])}>{a.status === "suspended" ? "Restore" : "Suspend"}</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="border-t px-5 py-3 text-small text-muted-foreground">To reset someone&apos;s 2FA, remove their authenticator in the Firebase console (Authentication → user → Multi-factor). They set a new one up at their next sign-in.</p>
          </Panel>
        )}
      </Loaded>
      <Loaded query={links}>
        {({ analysts }) => (
          <div className="mt-5 space-y-5">
            <Panel title="Added per day" note="Creators saved in the last 7 days.">
              <Table>
                <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Analyst</TableHead>{analysts[0]?.perDay.map((d) => <TableHead key={d.day} className="text-right">{d.day}</TableHead>)}</TableRow></TableHeader>
                <TableBody>{analysts.map((a) => <TableRow key={a.name}><TableCell className="font-medium">{a.name}</TableCell>{a.perDay.map((d) => <TableCell key={d.day} className="text-right font-mono text-small">{d.count}</TableCell>)}</TableRow>)}</TableBody>
              </Table>
              {!analysts.length && <p className="px-5 py-8 text-center text-body">No links submitted yet.</p>}
            </Panel>
            {analysts.length > 0 && (
              <Panel title="What their links led to" note="All time. Needed a check is the share of saved creators the AI wasn't sure about.">
                <Table>
                  <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Analyst</TableHead><TableHead className="text-right">Saved</TableHead><TableHead className="text-right">Needed a check</TableHead>{REFUSED.map(([k, label]) => <TableHead key={k} className="text-right">{label}</TableHead>)}</TableRow></TableHeader>
                  <TableBody>
                    {analysts.map((a) => {
                      const n = (k: string) => a.results[k] ?? 0;
                      const saved = n("saved") + n("review");
                      return (
                        <TableRow key={a.name}>
                          <TableCell className="font-medium">{a.name}</TableCell>
                          <TableCell className="text-right font-mono text-small">{saved}</TableCell>
                          <TableCell className="text-right font-mono text-small">{saved ? `${Math.round((n("review") / saved) * 100)}%` : "No data"}</TableCell>
                          {REFUSED.map(([k]) => <TableCell key={k} className="text-right font-mono text-small">{n(k)}</TableCell>)}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Panel>
            )}
          </div>
        )}
      </Loaded>
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
      {editing && <TargetsDialog analyst={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

type Row = Awaited<ReturnType<typeof adminService.analysts>>[number] & Partial<AnalystRow>;

function TargetsDialog({ analyst, onClose }: { analyst: Row; onClose: () => void }) {
  const [daily, setDaily] = useState(String(analyst.targetDaily ?? 5));
  const [monthly, setMonthly] = useState(String(analyst.targetMonthly ?? 100));
  const [niches, setNiches] = useState((analyst.niches ?? []).join(", "));
  const [cities, setCities] = useState((analyst.cities ?? []).join(", "));
  const save = useAction(portalService.updateAnalyst, () => "Saved");
  const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{analyst.name}</DialogTitle><DialogDescription>Targets and what they should focus on. Empty niches or cities means any.</DialogDescription></DialogHeader>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.run([analyst.id, { targetDaily: Number(daily), targetMonthly: Number(monthly), niches: list(niches), cities: list(cities) }], onClose); }}>
          <Field id="t-daily" label="Daily target"><Input id="t-daily" type="number" min={0} value={daily} onChange={(e) => setDaily(e.target.value)} /></Field>
          <Field id="t-monthly" label="Monthly target"><Input id="t-monthly" type="number" min={0} value={monthly} onChange={(e) => setMonthly(e.target.value)} /></Field>
          <Field id="t-niches" label="Niches" className="sm:col-span-2" hint="Comma-separated"><Input id="t-niches" value={niches} onChange={(e) => setNiches(e.target.value)} /></Field>
          <Field id="t-cities" label="Cities" className="sm:col-span-2" hint="Comma-separated"><Input id="t-cities" value={cities} onChange={(e) => setCities(e.target.value)} /></Field>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={save.busy}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: "", email: "" } });
  const invite = useAction(adminService.inviteAnalyst, (_, name) => ({ title: `${name} invited`, description: "They must sign in with this email within 48 hours." }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Invite analyst</DialogTitle><DialogDescription>They can add creators from profile links. They never see numbers or contacts.</DialogDescription></DialogHeader>
        <form noValidate className="space-y-5" onSubmit={handleSubmit((v) => invite.run([v.name, v.email], onClose))}>
          <Field id="an-name" label="Name" error={errors.name?.message}><Input id="an-name" autoFocus aria-invalid={!!errors.name} {...register("name")} /></Field>
          <Field id="an-email" label="Email" error={errors.email?.message}><Input id="an-email" type="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={invite.busy}>Send invite</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
