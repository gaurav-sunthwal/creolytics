"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { count } from "@/lib/format";
import { shortlistService, requestService } from "@/lib/services/lists";

const listSchema = z.object({ name: z.string().trim().min(1, "Give the shortlist a name.").max(60, "Keep it under 60 characters.") });

/** Creates a shortlist, or renames one when `rename` is set. */
export function NewListDialog({ creatorIds = [], rename, onClose }: { creatorIds?: string[]; rename?: { id: string; name: string }; onClose: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(listSchema), defaultValues: { name: rename?.name ?? "" } });
  const save = useAction(
    (name: string) => (rename ? shortlistService.rename(rename.id, name) : shortlistService.create(name, creatorIds)),
    (_, name) => (rename ? `Renamed to ${name}` : { title: `${name} created`, description: creatorIds.length ? `${count(creatorIds.length, "creator")} added.` : "Add creators to it from Discover." }),
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{rename ? "Rename shortlist" : "New shortlist"}</DialogTitle>
          <DialogDescription>Name it after the campaign so your team can find it.</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" noValidate onSubmit={handleSubmit(({ name }) => save.run([name], onClose))}>
          <Field id="list-name" label="Shortlist name" error={errors.name?.message}><Input id="list-name" autoFocus aria-invalid={!!errors.name} placeholder="Diwali Campaign" {...register("name")} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={save.busy}>{rename ? "Save name" : "Create shortlist"}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const today = () => new Date().toLocaleDateString("en-CA");
const requestSchema = z.object({
  campaign: z.string().trim().min(1, "Enter the campaign name.").max(80, "Keep it under 80 characters."),
  purpose: z.string().trim().min(10, "Add a sentence about how you'll use the list.").max(500, "Keep it under 500 characters."),
  startDate: z.string().min(1, "Pick a start date.").refine((d) => d >= today(), "Pick today or a later date."),
});

export function RequestDialog({ list, credits, onClose }: { list: { id: string; name: string; creatorIds: string[]; cost: number }; credits: number; onClose: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(requestSchema), defaultValues: { campaign: list.name, purpose: "", startDate: "" } });
  const send = useAction(requestService.create, () => ({ title: "Request sent", description: "You'll get a notification when an admin has checked it." }));
  const short = list.cost > credits;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request approved list</DialogTitle>
          <DialogDescription>An admin checks each request before any contact details are shown.</DialogDescription>
        </DialogHeader>
        <form className="space-y-5" noValidate onSubmit={handleSubmit((v) => send.run([list.id, v.campaign, v.purpose, v.startDate], onClose))}>
          <dl className="grid grid-cols-3 gap-3 rounded-lg bg-subtle p-4">
            {([["Creators", list.creatorIds.length], ["Already unlocked", list.creatorIds.length - list.cost], ["Credits on approval", list.cost]] as const).map(([k, n]) => (
              <div key={k} className="flex flex-col justify-between"><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-1 font-mono text-xl font-medium">{n}</dd></div>
            ))}
          </dl>
          {short && <p role="alert" className="text-small text-destructive">This list needs {list.cost} credits and you have {credits}. Remove some creators or top up first.</p>}
          <Field id="campaign" label="Campaign name" error={errors.campaign?.message}><Input id="campaign" aria-invalid={!!errors.campaign} {...register("campaign")} /></Field>
          <Field id="purpose" label="Purpose" error={errors.purpose?.message}><Textarea id="purpose" aria-invalid={!!errors.purpose} placeholder="Outreach for our Diwali collection, two reels per creator" {...register("purpose")} /></Field>
          <Field id="start" label="Expected start date" error={errors.startDate?.message}><Input id="start" type="date" min={today()} aria-invalid={!!errors.startDate} {...register("startDate")} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={send.busy} disabled={short}>Send request</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
