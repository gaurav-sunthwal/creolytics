"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Building2, ClipboardCheck, Loader2, MailCheck, Search, Store, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appRole, demoUsers, FREE_UNLOCKS } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { firebaseEnabled } from "@/lib/firebase";
import { authService, firebaseAuthService } from "@/lib/services/public";
import type { Role } from "@/types";

const textLink = "focus-ring rounded font-medium text-primary underline-offset-4 hover:underline";
const icons = { client: Search, analyst: UserPlus, admin: ClipboardCheck };
const email = z.email("Enter a valid email address.");

function DemoLoginForm() {
  const router = useRouter();
  const signIn = useAction(authService.signIn, (_, role) => `Signed in as ${demoUsers[role].name}`);
  const enter = (role: Role) => signIn.run([role], () => router.push(demoUsers[role].path));
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email, password: z.string().min(1, "Enter your password.") })), defaultValues: { email: "", password: "" } });
  return (
    <>
      <h1 className="text-[32px] leading-tight">Log in</h1>
      <p className="mt-2 text-body">Demo sign-in. No password needed.</p>
      <ul className="mt-6 space-y-2.5">
        {[appRole].map((r) => {
          const Icon = icons[r];
          return (
            <li key={r}>
              <button type="button" disabled={signIn.busy} onClick={() => enter(r)} className="focus-ring group flex w-full items-center gap-4 rounded-2xl border bg-card p-4 text-left transition-colors hover:border-primary disabled:opacity-60">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary"><Icon className="size-5" strokeWidth={1.75} /></span>
                <span className="flex-1"><span className="block font-medium">Continue as {demoUsers[r].title}</span><span className="block text-small text-muted-foreground">{demoUsers[r].about}</span></span>
                {signIn.busyWith?.[0] === r ? <Loader2 className="size-5 animate-spin text-primary" /> : <ArrowRight className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="my-7 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or with email</div>
      <form noValidate className="space-y-4" onSubmit={handleSubmit(() => enter(appRole))}>
        <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" error={errors.password?.message} hint="Demo only. Any password works, and it isn't stored."><Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" variant="outline" className="w-full" disabled={signIn.busy}>Log in</Button>
      </form>
      <p className="mt-6 flex justify-between text-small"><Link href="/forgot-password" className={textLink}>Forgot password?</Link><span className="text-body">New here? <Link href="/signup" className={textLink}>Start free</Link></span></p>
    </>
  );
}

/** Real sign-in when Firebase is set up; the role picker demo otherwise. */
export function LoginForm() {
  return firebaseEnabled ? <RealLoginForm /> : <DemoLoginForm />;
}

function RealLoginForm() {
  const router = useRouter();
  const open = () => router.push(demoUsers[appRole].path);
  const google = useAction(firebaseAuthService.google);
  const withEmail = useAction(firebaseAuthService.email);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email, password: z.string().min(1, "Enter your password.") })), defaultValues: { email: "", password: "" } });
  return (
    <>
      <h1 className="text-[32px] leading-tight">Log in</h1>
      <Button type="button" variant="outline" className="mt-7 w-full" loading={google.busy} disabled={withEmail.busy} onClick={() => google.run([], open)}>Continue with Google</Button>
      <div className="my-7 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or with email</div>
      <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => withEmail.run([v.email, v.password], open))}>
        <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" error={errors.password?.message}><Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={withEmail.busy} disabled={google.busy}>Log in</Button>
      </form>
      <p className="mt-6 flex justify-between text-small"><Link href="/forgot-password" className={textLink}>Forgot password?</Link><span className="text-body">New here? <Link href="/signup" className={textLink}>Start free trial</Link></span></p>
    </>
  );
}

const signupSchema = z.object({
  type: z.enum(["Brand", "Agency"]), company: z.string().trim().min(2, "Enter your company name."), name: z.string().trim().min(2, "Enter your name."), email,
  password: z.string().min(8, "Use at least 8 characters."),
});

export function SignupForm() {
  const router = useRouter();
  const signUp = useAction(
    async (v: z.infer<typeof signupSchema>) => void (await (firebaseEnabled ? firebaseAuthService.signUp(v) : authService.signUp(v))),
    (_, v) => ({ title: `Welcome, ${v.name}`, description: firebaseEnabled ? `We sent a link to ${v.email} to confirm your email.` : "This demo opens a sample account, Tara & Thread." }),
  );
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(signupSchema), defaultValues: { type: "Brand" as const, company: "", name: "", email: "", password: "" } });
  return (
    <>
      <h1 className="text-[32px] leading-tight">Start your free trial</h1>
      <p className="mt-2 text-body">{FREE_UNLOCKS} free unlocks. No card required.</p>
      {/* The password goes to Firebase only. The demo drops it. */}
      <form noValidate className="mt-7 space-y-5" onSubmit={handleSubmit((v) => signUp.run([v], () => router.push("/app")))}>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">I work at</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["Brand", "A brand", Store], ["Agency", "An agency", Building2]] as const).map(([value, label, Icon]) => (
              <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3.5 font-medium transition-colors hover:border-border-strong has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/40"><input type="radio" value={value} className="sr-only" {...register("type")} /><Icon className="size-5 text-primary" strokeWidth={1.75} /> {label}</label>
            ))}
          </div>
        </fieldset>
        <Field id="company" label="Company name" error={errors.company?.message}><Input id="company" autoComplete="organization" aria-invalid={!!errors.company} {...register("company")} /></Field>
        <Field id="name" label="Your name" error={errors.name?.message}><Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} /></Field>
        <Field id="email" label="Work email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" hint="At least 8 characters" error={errors.password?.message}><Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={signUp.busy}>Create account</Button>
      </form>
      <p className="mt-6 text-small text-body">Already have an account? <Link href="/login" className={textLink}>Log in</Link></p>
    </>
  );
}

export function ForgotForm() {
  const [sentTo, setSentTo] = useState("");
  const send = useAction(firebaseEnabled ? firebaseAuthService.resetPassword : authService.resetPassword);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: "" } });
  if (sentTo)
    return (
      <div role="status">
        <MailCheck className="size-8 text-primary" strokeWidth={1.5} /><h1 className="mt-5 text-[32px] leading-tight">Check your inbox</h1>
        <p className="mt-2 text-body">If {sentTo} has an account, a reset link is on its way.{firebaseEnabled ? "" : " This is a demo, so no email was sent."}</p>
        <Button asChild variant="outline" className="mt-6"><Link href="/login">Back to log in</Link></Button>
      </div>
    );
  return (
    <>
      <h1 className="text-[32px] leading-tight">Reset your password</h1>
      <p className="mt-2 text-body">Enter your email and we&apos;ll send you a link.</p>
      <form noValidate className="mt-7 space-y-5" onSubmit={handleSubmit((v) => send.run([v.email], () => setSentTo(v.email)))}>
        <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Button type="submit" className="w-full" loading={send.busy}>Send reset link</Button>
      </form>
      <p className="mt-6 text-small"><Link href="/login" className={textLink}>Back to log in</Link></p>
    </>
  );
}
