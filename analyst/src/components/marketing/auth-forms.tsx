"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Building2, MailCheck, Store } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appRole, roles, FREE_UNLOCKS } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { firebaseAuthService, type SecondStep } from "@/lib/services/public";

const textLink = "focus-ring rounded font-medium text-primary underline-offset-4 hover:underline";
const email = z.email("Enter a valid email address.");

export function LoginForm() {
  const router = useRouter();
  const open = () => router.push(roles[appRole].path);
  const staff = appRole !== "client";
  const [second, setSecond] = useState<SecondStep | null>(null);
  const google = useAction(firebaseAuthService.google);
  const withEmail = useAction(firebaseAuthService.email);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email, password: z.string().min(1, "Enter your password.") })), defaultValues: { email: "", password: "" } });
  if (second) return <TwoFactor step={second} onDone={(signedIn) => (signedIn ? open() : setSecond(null))} />;
  return (
    <>
      <h1>Welcome <em>back</em></h1>
      <p className="mt-2.5 text-body">Log in to your analyst workspace.</p>
      {/* Staff sign in with a password and an authenticator app only. */}
      {!staff && <><Button type="button" variant="outline" className="mt-7 w-full" loading={google.busy} disabled={withEmail.busy} onClick={() => google.run([], open)}>Continue with Google</Button>
        <div className="my-7 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or with email</div></>}
      <form noValidate className={staff ? "mt-7 space-y-4" : "space-y-4"} onSubmit={handleSubmit((v) => withEmail.run([v.email, v.password], (r) => (r && "step" in r ? setSecond(r) : open())))}>
        <Field id="email" label="Email address" error={errors.email?.message}><Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <div className="relative">
          <Field id="password" label="Password" error={errors.password?.message}><PasswordInput id="password" placeholder="Enter your password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
          <Link href="/forgot-password" className={`${textLink} absolute top-0 right-0 text-sm`}>Forgot password?</Link>
        </div>
        <Button type="submit" className="mt-1 w-full text-base" loading={withEmail.busy} disabled={google.busy}>Log in {!withEmail.busy && <ArrowRight className="transition-transform group-hover/button:translate-x-1" />}</Button>
      </form>
    </>
  );
}

/** The authenticator-app step: enter a code, or set the app up on first sign-in. */
function TwoFactor({ step, onDone }: { step: SecondStep; onDone: (signedIn: boolean) => void }) {
  const [code, setCode] = useState("");
  const verify = useAction(firebaseAuthService.verifyCode);
  const enroll = useAction(firebaseAuthService.enroll, () => ({ title: "Authenticator app added", description: "Log in again and enter a code from the app." }));
  const valid = /^\d{6}$/.test(code);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (step.step === "code") verify.run([step.resolver, code], () => onDone(true));
    else enroll.run([step.secret, code], () => onDone(false));
  };
  return (
    <>
      <h1 className="text-[32px] leading-tight">{step.step === "code" ? "Enter your code" : "Set up 2FA"}</h1>
      {step.step === "code" ? <p className="mt-2 text-body">Open your authenticator app and type the 6-digit code for Creolytics.</p> : (
        <div className="mt-3 space-y-3 text-body">
          <p>Your account needs an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password or similar). Add an account in the app with this key:</p>
          <p className="rounded-lg bg-subtle px-3.5 py-3 font-mono text-sm tracking-wider break-all select-all">{step.secret.secretKey}</p>
          <p className="text-small">On a phone, you can <a className={textLink} href={step.qrUrl}>open the setup link</a> instead. Then type the code the app shows.</p>
        </div>
      )}
      <form noValidate className="mt-6 space-y-4" onSubmit={submit}>
        <Field id="code" label="6-digit code"><Input id="code" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field>
        <Button type="submit" className="w-full" disabled={!valid} loading={verify.busy || enroll.busy}>{step.step === "code" ? "Verify" : "Turn on 2FA"}</Button>
      </form>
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
    async (v: z.infer<typeof signupSchema>) => void (await firebaseAuthService.signUp(v)),
    (_, v) => ({ title: `Welcome, ${v.name}`, description: `We sent a link to ${v.email} to confirm your email.` }),
  );
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(signupSchema), defaultValues: { type: "Brand" as const, company: "", name: "", email: "", password: "" } });
  return (
    <>
      <h1 className="text-[32px] leading-tight">Start your free trial</h1>
      <p className="mt-2 text-body">{FREE_UNLOCKS} free unlocks. No card required.</p>
      {/* The password goes to Firebase only. */}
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
        <Field id="email" label="Work email" error={errors.email?.message}><Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field id="password" label="Password" hint="At least 8 characters" error={errors.password?.message}><PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} /></Field>
        <Button type="submit" className="w-full" loading={signUp.busy}>Create account</Button>
      </form>
      <p className="mt-6 text-small text-body">Already have an account? <Link href="/login" className={textLink}>Log in</Link></p>
    </>
  );
}

export function ForgotForm() {
  const [sentTo, setSentTo] = useState("");
  const send = useAction(firebaseAuthService.resetPassword);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: "" } });
  if (sentTo)
    return (
      <div role="status" className="text-center">
        <MailCheck className="mx-auto size-8 text-primary" strokeWidth={1.5} /><h1 className="mt-5 text-[32px] leading-tight">Check your inbox</h1>
        <p className="mt-2 text-body">If {sentTo} has an account, a reset link is on its way.</p>
        <Button asChild variant="outline" className="mt-6"><Link href="/login">Back to log in</Link></Button>
      </div>
    );
  return (
    <>
      <h1 className="text-[32px] leading-tight">Reset your password</h1>
      <p className="mt-2 text-body">Enter your email and we&apos;ll send you a link.</p>
      <form noValidate className="mt-7 space-y-5" onSubmit={handleSubmit((v) => send.run([v.email], () => setSentTo(v.email)))}>
        <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Button type="submit" className="w-full" loading={send.busy}>Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link href="/login" className={textLink}>Back to log in</Link></p>
    </>
  );
}
