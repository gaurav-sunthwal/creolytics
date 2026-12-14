"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Flag } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/badges";
import { Field } from "@/components/field";
import { LiveHandle } from "@/components/live-handle";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { ago, inr } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";
import type { Creator } from "@/types";

export function Reverify() {
  const query = useQuery({ queryKey: ["reverify"], queryFn: analystService.queue });
  const { data: days = 60 } = useQuery({ queryKey: ["reverify-days"], queryFn: analystService.reverifyDays });
  const [checking, setChecking] = useState<Creator>();
  return (
    <>
      <PageHeader title="Re-verify queue">Your creators that clients reported, or that nobody has checked in {days} days.</PageHeader>
      <Loaded query={query}>
        {(rows) => (
          <Panel>
            {rows.length ? (
              <ul className="divide-y">
                {rows.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4">
                    <span className="flex min-w-0 flex-1 basis-64 items-center gap-3"><Avatar name={c.name} /><span className="min-w-0"><span className="block truncate font-medium">{c.name}</span><span className="block truncate text-small text-muted-foreground"><LiveHandle creator={c} base="/analyst/lookup" />, {c.category}</span></span></span>
                    <span className="basis-64 space-y-1 text-small text-body">
                      {c.report ? <><Chip tone="bad" icon={Flag}>Reported by a client</Chip><span className="block">{c.report.reason}</span></> : <>Last checked {ago(c.lastVerifiedAt)}</>}
                    </span>
                    <span className="font-mono text-small">{inr(c.ratePerReel)} <span className="font-sans text-muted-foreground">a reel</span></span>
                    <Button size="sm" onClick={() => setChecking(c)}>Re-verify</Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty icon={CircleCheck} title="Everything is up to date">Creators come back here {days} days after their last check.</Empty>
            )}
          </Panel>
        )}
      </Loaded>
      {checking && <ReverifyDialog creator={checking} onClose={() => setChecking(undefined)} />}
    </>
  );
}

const schema = z.object({
  ratePerReel: z.number("Enter the rate.").positive("Enter the rate the creator quoted."),
  ratePerStory: z.number("Enter 0 if there is no story rate.").min(0, "Enter 0 or more."),
  email: z.union([z.literal(""), z.email("Check this email address.")]),
  phone: z.string(),
}).refine((v) => v.email || v.phone.trim(), { path: ["email"], message: "Keep an email or a phone number." });

function ReverifyDialog({ creator, onClose }: { creator: Creator; onClose: () => void }) {
  const { ratePerReel, ratePerStory, email, phone } = creator;
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { ratePerReel, ratePerStory, email, phone } });
  const save = useAction(analystService.reverify, () => ({ title: `${creator.name} re-verified`, description: "Clients now see today as the last check." }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Re-verify {creator.name}</DialogTitle><DialogDescription>Confirm these with the creator and correct what changed.</DialogDescription></DialogHeader>
        {creator.report && <p className="rounded-lg bg-destructive-soft p-3 text-small text-destructive"><span className="font-medium">Client report:</span> {creator.report.reason}</p>}
        <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit((v) => save.run([creator.id, { ...v, phone: v.phone.trim() }], onClose))}>
          <Field id="rv-reel" label="Rate per reel (₹)" error={errors.ratePerReel?.message}><Input id="rv-reel" type="number" aria-invalid={!!errors.ratePerReel} {...register("ratePerReel", { valueAsNumber: true })} /></Field>
          <Field id="rv-story" label="Rate per story (₹)" error={errors.ratePerStory?.message}><Input id="rv-story" type="number" aria-invalid={!!errors.ratePerStory} {...register("ratePerStory", { valueAsNumber: true })} /></Field>
          <Field id="rv-email" label="Email" error={errors.email?.message}><Input id="rv-email" type="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
          <Field id="rv-phone" label="Phone"><Input id="rv-phone" type="tel" {...register("phone")} /></Field>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={save.busy}>Mark as verified</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
