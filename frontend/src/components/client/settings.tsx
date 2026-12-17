"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useMe } from "@/components/app-provider";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/badges";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { mobile } from "@/lib/mobile";
import { accountService } from "@/lib/services/account";
import type { Client, Member } from "@/types";

export function ClientSettings() {
  const me = useMe();
  const query = useQuery({ queryKey: ["account"], queryFn: accountService.get });
  return (
    <>
      <PageHeader title="Settings">Your company and your team.</PageHeader>
      <Loaded query={query}>
        {({ client, members }) => (
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Profile key={`${client.company} ${me?.phone}`} client={client} phone={me?.phone ?? ""} owner={members[0]} />
            <Team client={client} members={members} />
          </div>
        )}
      </Loaded>
    </>
  );
}

const companySchema = z.object({ company: z.string().trim().min(2, "Enter your company name.").max(60, "Keep it under 60 characters."), phone: z.union([z.literal(""), mobile]) });

function Profile({ client, phone, owner }: { client: Client; phone: string; owner?: Member }) {
  const { register, handleSubmit, formState: { errors, isDirty } } = useForm({ resolver: zodResolver(companySchema), defaultValues: { company: client.company, phone } });
  const save = useAction(accountService.save, () => "Company details saved");
  return (
    <Panel title="Profile and company">
      <form noValidate className="space-y-5 p-5 pt-1" onSubmit={handleSubmit((v) => save.run([v.company, v.phone || undefined]))}>
        <div className="flex items-center gap-4"><Avatar name={owner?.name ?? client.company} className="size-12 text-base" /><div><p className="font-medium">{owner?.name}</p><p className="text-small text-muted-foreground">{owner?.email}</p></div></div>
        <Field id="company" label="Company name" error={errors.company?.message}><Input id="company" aria-invalid={!!errors.company} autoComplete="organization" {...register("company")} /></Field>
        <Field id="phone" label="Your mobile number" hint="In the watermark over your contact lists, with your name and user ID." error={errors.phone?.message}><Input id="phone" type="tel" aria-invalid={!!errors.phone} autoComplete="tel" {...register("phone")} /></Field>
        <dl className="grid grid-cols-2 gap-4 text-small"><div><dt className="text-muted-foreground">Client ID</dt><dd className="mt-0.5 font-mono">{client.id}</dd></div><div><dt className="text-muted-foreground">Account type</dt><dd className="mt-0.5">{client.type}</dd></div></dl>
        <div className="flex justify-end"><Button type="submit" disabled={!isDirty} loading={save.busy}>Save changes</Button></div>
      </form>
    </Panel>
  );
}

const inviteSchema = z.object({ name: z.string().trim().min(2, "Enter a name."), email: z.email("Enter a valid email address.") });

function Team({ client, members }: { client: Client; members: Member[] }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(inviteSchema), defaultValues: { name: "", email: "" } });
  const invite = useAction(accountService.invite, (_, name) => ({ title: `${name} invited`, description: "We don't send an email yet. Ask them to sign up with this address to join your team." }));
  const remove = useAction(accountService.removeMember, () => "Member removed");
  return (
    <Panel title="Team" note={`${members.length} of ${client.seats} seats used`}>
      <ul className="divide-y border-y">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-3">
            <Avatar name={m.name} />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.name}</span><span className="block truncate text-small text-muted-foreground">{m.email}</span></span>
            <Chip tone={m.status === "invited" ? "warn" : "grey"}>{m.status === "invited" ? "Invited" : m.role}</Chip>
            {m.role !== "Owner" && <Button size="sm" variant="ghost" aria-label={`Remove ${m.name}`} disabled={remove.busy} onClick={() => remove.run([m.id])}>Remove</Button>}
          </li>
        ))}
      </ul>
      <form noValidate className="grid gap-4 p-5 sm:grid-cols-2" onSubmit={handleSubmit((v) => invite.run([v.name, v.email], () => reset()))}>
        <Field id="member-name" label="Name" error={errors.name?.message}><Input id="member-name" aria-invalid={!!errors.name} {...register("name")} /></Field>
        <Field id="member-email" label="Work email" error={errors.email?.message}><Input id="member-email" type="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Button type="submit" variant="outline" className="sm:col-span-2 sm:justify-self-end" loading={invite.busy}>Invite member</Button>
      </form>
    </Panel>
  );
}
