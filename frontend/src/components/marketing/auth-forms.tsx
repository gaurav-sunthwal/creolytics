"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Building2, ClipboardCheck, Loader2, MailCheck, Search, Store, UserPlus } from "lucide-react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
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

const Or = () => <div className="my-7 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or with email</div>;

/** Google's own mark. Their rules don't allow other colours. */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" aria-hidden className="size-5">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Signs in or signs up: Google accounts don't need to know which. */
function useGoogle() {
  const router = useRouter();
  const [newCompany, setNewCompany] = useState(false);
  const { run, busy } = useAction(firebaseAuthService.google);
  const start = () => run([], (r) => (r.newCompany ? setNewCompany(true) : router.push(demoUsers[appRole].path)));
  return { newCompany, busy, button: (disabled: boolean) => <Button type="button" variant="outline" className="mt-7 w-full" loading={busy} disabled={disabled} onClick={start}><GoogleMark /> Continue with Google</Button> };
}

const companyFields = { type: z.enum(["Brand", "Agency"]), company: z.string().trim().min(2, "Enter your company name.") };

function CompanyType({ field }: { field: UseFormRegisterReturn }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">I work at</legend>
      <div className="grid grid-cols-2 gap-3">
        {([["Brand", "A brand", Store], ["Agency", "An agency", Building2]] as const).map(([value, label, Icon]) => (
          <label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3.5 font-medium transition-colors hover:border-border-strong has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/40"><input type="radio" value={value} className="sr-only" {...field} /><Icon className="size-5 text-primary" strokeWidth={1.75} /> {label}</label>
        ))}
      </div>
    </fieldset>
  );
}

/** After a first Google sign-in: the two things Google can't tell us. */
function CompanyStep() {
  const router = useRouter();
  const save = useAction(firebaseAuthService.setCompany);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object(companyFields)), defaultValues: { type: "Brand" as const, company: "" } });
  return (
    <>
      <h1 className="text-[32px] leading-tight">Where do you work?</h1>
      <p className="mt-2 text-body">Your account is ready. Creators see this name when you send them an offer.</p>
      <form noValidate className="mt-7 space-y-5" onSubmit={handleSubmit((v) => save.run([v], () => router.push("/app")))}>
        <CompanyType field={register("type")} />
        <Field id="company" label="Company name" error={errors.company?.message}><Input id="company" autoFocus autoComplete="organization" aria-invalid={!!errors.company} {...register("company")} /></Field>
        <Button type="submit" className="w-full" loading={save.busy}>Continue</Button>
      </form>
    </>
  );
}

function RealLoginForm() {
  const router = useRouter();
  const open = () => router.push(demoUsers[appRole].path);
  const google = useGoogle();
  const withEmail = useAction(firebaseAuthService.email);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email, password: z.string().min(1, "Enter your password.") })), defaultValues: { email: "", password: "" } });
  if (google.newCompany) return <CompanyStep />;
  return (
    <>
      <h1 className="text-[32px] leading-tight">Log in</h1>
      {google.button(withEmail.busy)}
      <Or />
      <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => withEmail.run([v.email, v.password], open))}>
        <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" error={errors.password?.message}><Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={withEmail.busy} disabled={google.busy}>Log in</Button>
      </form>
      <p className="mt-6 flex justify-between text-small"><Link href="/forgot-password" className={textLink}>Forgot password?</Link><span className="text-body">New here? <Link href="/signup" className={textLink}>Start free</Link></span></p>
    </>
  );
}

const signupSchema = z.object({
  ...companyFields, name: z.string().trim().min(2, "Enter your name."), email,
  password: z.string().min(8, "Use at least 8 characters."),
});

export function SignupForm() {
  const router = useRouter();
  const google = useGoogle();
  const signUp = useAction(
    async (v: z.infer<typeof signupSchema>) => void (await (firebaseEnabled ? firebaseAuthService.signUp(v) : authService.signUp(v))),
    (_, v) => ({ title: `Welcome, ${v.name}`, description: firebaseEnabled ? `We sent a link to ${v.email} to confirm your email.` : "This demo opens a sample account, Tara & Thread." }),
  );
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(signupSchema), defaultValues: { type: "Brand" as const, company: "", name: "", email: "", password: "" } });
  if (google.newCompany) return <CompanyStep />;
  return (
    <>
      <h1 className="text-[32px] leading-tight">Create your free account</h1>
      <p className="mt-2 text-body">{FREE_UNLOCKS} free unlocks. No card required.</p>
      {/* The password goes to Firebase only. The demo drops it. */}
      {firebaseEnabled && <>{google.button(signUp.busy)}<Or /></>}
      <form noValidate className={firebaseEnabled ? "space-y-4" : "mt-7 space-y-4"} onSubmit={handleSubmit((v) => signUp.run([v], () => router.push("/app")))}>
        <CompanyType field={register("type")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="company" label="Company name" error={errors.company?.message}><Input id="company" autoComplete="organization" aria-invalid={!!errors.company} {...register("company")} /></Field>
          <Field id="name" label="Your name" error={errors.name?.message}><Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} /></Field>
        </div>
        <Field id="email" label="Work email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" hint="At least 8 characters" error={errors.password?.message}><Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={signUp.busy} disabled={google.busy}>Create account</Button>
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
