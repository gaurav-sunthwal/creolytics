"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Field } from "@/components/field";
import { after, PhoneField, textLink } from "@/components/marketing/auth-forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAction } from "@/hooks/use-action";
import type { Me } from "@/lib/api";
import { mobile } from "@/lib/mobile";
import { accountService } from "@/lib/services/account";
import { firebaseAuthService } from "@/lib/services/public";

const AGENCY = "Agency";
const OTHER = "Other";
const roles = ["Founder or owner", "Marketing", "Influencer marketing", "Social media", "Brand manager", AGENCY, "Freelancer", OTHER];

const focusHeading = (heading: HTMLElement | null) => heading?.focus();

/** The second page of signing up. The portal sends people back here until it is answered. */
export function Onboarding() {
  const router = useRouter();
  const { data: me, isPending, error, refetch } = useQuery({ queryKey: ["me"], queryFn: firebaseAuthService.restore });
  const signedOut = me === null;
  const finished = !!me && !me.client?.needsSetup;
  useEffect(() => {
    if (signedOut) router.replace(`/login${location.search}`);
    else if (finished) router.replace(after("/app"));
  }, [signedOut, finished, router]);

  if (error && !me) return <div role="alert"><p className="mb-5 text-body">{error.message}</p><Button onClick={() => void refetch()}>Try again</Button></div>;
  if (isPending || signedOut || finished) return <div role="status" aria-label="Loading" className="min-h-[470px] w-full max-w-[400px] space-y-5"><Skeleton className="h-8 w-56" /><Skeleton className="h-11" /><Skeleton className="h-11" /></div>;
  return <RoleStep me={me} />;
}

function RoleStep({ me }: { me: Me }) {
  const router = useRouter();
  const askPhone = !me.phone; // Google doesn't tell us it.
  const schema = z.object({ role: z.string(), other: z.string().trim().max(60, "Keep it under 60 characters."), phone: askPhone ? mobile : z.string() })
    .refine((v) => v.role !== OTHER || v.other.length > 1, { path: ["other"], message: "Type your role." });
  const { register, handleSubmit, control, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { role: "", other: "", phone: "" } });
  const role = useWatch({ control, name: "role" });
  // Saving refreshes `me`, and Onboarding then opens the portal.
  const save = useAction(accountService.setUp);
  const switchAccount = async () => {
    await firebaseAuthService.signOut();
    router.push("/login");
  };
  return (
    <>
      <div role="progressbar" aria-label="Sign-up" aria-valuemin={1} aria-valuemax={2} aria-valuenow={2} className="absolute inset-x-0 top-0 h-1.5 bg-primary" />
      <form noValidate className="min-h-[470px] w-full max-w-[560px] animate-page-in" onSubmit={handleSubmit((v) => save.run([{ jobRole: v.role === OTHER ? v.other : v.role, type: v.role === AGENCY ? "Agency" : "Brand", phone: askPhone ? v.phone : undefined }]))}>
        <p className="text-sm text-muted-foreground">Step 2 of 2</p>
        <h1 ref={focusHeading} tabIndex={-1} id="question" className="mt-4">Which best describes your role?</h1>
        <p className="mt-2 text-body [overflow-wrap:anywhere]">You&apos;re signing up with {me.email}. <button type="button" className={textLink} onClick={() => void switchAccount()}>Use another account</button></p>
        <div role="radiogroup" aria-labelledby="question" className="mt-7 flex flex-wrap gap-3">
          {roles.map((r) => (
            <label key={r} className="flex min-h-11 cursor-pointer items-center rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors hover:border-border-strong hover:bg-subtle has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"><input type="radio" value={r} className="sr-only" {...register("role")} /> {r}</label>
          ))}
        </div>
        <div className="max-w-[400px] space-y-4.5 pt-6">
          {role === OTHER && <Field id="other" label="Your role" error={errors.other?.message}><Input id="other" placeholder="Type your role" autoComplete="organization-title" aria-invalid={!!errors.other} {...register("other")} /></Field>}
          {askPhone && <PhoneField field={register("phone")} error={errors.phone?.message} />}
        </div>
        <Button type="submit" className="mt-8 min-w-44" disabled={!role} loading={save.busy}>Done</Button>
      </form>
    </>
  );
}
