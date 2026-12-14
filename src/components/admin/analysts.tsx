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
import { Loaded, Meter, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAction } from "@/hooks/use-action";
import { adminService } from "@/lib/services/admin";

const schema = z.object({ name: z.string().trim().min(2, "Enter a name."), email: z.email("Enter a valid email address.") });

export function Analysts() {
  const query = useQuery({ queryKey: ["analysts"], queryFn: adminService.analysts });
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <PageHeader title="Analysts" actions={<Button onClick={() => setInviting(true)}><UserPlus /> Invite analyst</Button>}>Who adds creators, how much, and how often it passes your check.</PageHeader>
      <Loaded query={query}>
        {(rows) => (
          <Panel>
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Analyst</TableHead><TableHead className="text-right">Entries</TableHead><TableHead className="text-right">Pending</TableHead><TableHead className="text-right">Approval rate</TableHead><TableHead className="text-right">Avg time per entry</TableHead><TableHead className="w-56">Weekly target</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={a.name} /><span><span className="flex items-center gap-2 font-medium">{a.name} {a.status === "invited" && <Chip tone="warn">Invited</Chip>}</span><span className="block text-small text-muted-foreground">{a.email}</span></span></span></TableCell>
                    <TableCell className="text-right font-mono text-small">{a.entries}</TableCell>
                    <TableCell className="text-right font-mono text-small">{a.pending}</TableCell>
                    <TableCell className="text-right font-mono text-small">{a.approvalRate === null ? "No data" : `${a.approvalRate}%`}</TableCell>
                    <TableCell className="text-right font-mono text-small">{a.avgMinutes ? `${a.avgMinutes} min` : "No data"}</TableCell>
                    <TableCell><span className="mb-1.5 flex justify-between text-small"><span className="text-muted-foreground">This week</span><span className="font-mono">{a.week} / {a.weeklyTarget}</span></span><Meter label={`${a.name}, weekly target`} value={a.week} max={a.weeklyTarget} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        )}
      </Loaded>
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
    </>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: "", email: "" } });
  const invite = useAction(adminService.inviteAnalyst, (_, name) => ({ title: `${name} invited`, description: "This is a demo, so no email was sent." }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Invite analyst</DialogTitle><DialogDescription>They can add creators and see only their own entries.</DialogDescription></DialogHeader>
        <form noValidate className="space-y-5" onSubmit={handleSubmit((v) => invite.run([v.name, v.email], onClose))}>
          <Field id="an-name" label="Name" error={errors.name?.message}><Input id="an-name" autoFocus aria-invalid={!!errors.name} {...register("name")} /></Field>
          <Field id="an-email" label="Email" error={errors.email?.message}><Input id="an-email" type="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={invite.busy}>Send invite</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
