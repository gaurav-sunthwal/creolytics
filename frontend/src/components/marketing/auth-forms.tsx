"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appRole, roles } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import type { Me } from "@/lib/api";
import { mobile } from "@/lib/mobile";
import { firebaseAuthService } from "@/lib/services/public";

export const textLink = "focus-ring rounded font-medium text-primary underline-offset-4 hover:underline";
const column = "w-full max-w-[440px] animate-page-in";
const email = z.email("Enter a valid email address.");

const Or = () => <div className="my-5 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or continue with email</div>;

/** Google's own mark. Their rules don't allow other colours. */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" aria-hidden className="size-5">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Where to go after signing in: the portal page that sent the person here, else `fallback`. Only /app/ paths, so the link can't send anyone off-site. */
export const after = (fallback: string) => {
  const next = new URLSearchParams(location.search).get("next");
  return next?.startsWith("/app/") ? next : fallback;
};

/** Sign up to log in and back, keeping ?next= so a payment that sent them here isn't lost. */
function SwitchLink({ to, children }: { to: string; children: React.ReactNode }) {
  const router = useRouter();
  return <Link href={to} className={textLink} onClick={(e) => { if (location.search && !e.metaKey && !e.ctrlKey) { e.preventDefault(); router.push(to + location.search); } }}>{children}</Link>;
}

/** Opens the portal, or the set-up steps for someone who hasn't finished them. */
function useEnter() {
  const router = useRouter();
  return (me: Me) => router.push(me.client?.needsSetup ? `/onboarding${location.search}` : after(roles[appRole].path));
}

/** Signs in or signs up: Google accounts don't need to know which. */
function GoogleButton({ disabled, onBusy }: { disabled: boolean; onBusy: (busy: boolean) => void }) {
  const enter = useEnter();
  const { run, busy } = useAction(firebaseAuthService.google);
  const start = () => { onBusy(true); run([], enter, () => onBusy(false)); };
  return <Button type="button" variant="outline" className="mt-7 w-full" loading={busy} disabled={disabled} onClick={start}><GoogleMark /> Continue with Google</Button>;
}

export function LoginForm() {
  const enter = useEnter();
  const [google, setGoogle] = useState(false);
  const withEmail = useAction(firebaseAuthService.email);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email, password: z.string().min(1, "Enter your password.") })), defaultValues: { email: "", password: "" } });
  return (
    <div className={column}>
      <h1>Welcome back</h1>
      <p className="mt-2 text-body">Log in to manage your shortlists and campaigns.</p>
      <GoogleButton disabled={withEmail.busy} onBusy={setGoogle} />
      <Or />
      <form noValidate className="space-y-4.5" onSubmit={handleSubmit((v) => withEmail.run([v.email, v.password], enter))}>
        <Field id="email" label="Email address" error={errors.email?.message}>
          <Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <div className="relative">
          <Field id="password" label="Password" error={errors.password?.message}>
            <PasswordInput id="password" placeholder="Enter your password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} />
          </Field>
          <Link href="/forgot-password" className={`${textLink} absolute top-0 right-0 text-sm`}>Forgot password?</Link>
        </div>
        <Button type="submit" className="mt-3 w-full" loading={withEmail.busy} disabled={google}>Log in</Button>
      </form>
      <p className="mt-6 text-sm text-body">New to Creolytics? <SwitchLink to="/signup">Sign up free</SwitchLink></p>
    </div>
  );
}

export const PhoneField = ({ field, error }: { field: UseFormRegisterReturn; error?: string }) => (
  <Field id="phone" label="Phone number" error={error}>
    <Input id="phone" type="tel" placeholder="10-digit mobile number" autoComplete="tel" aria-invalid={!!error} {...field} />
  </Field>
);

const signupSchema = z.object({ name: z.string().trim().min(2, "Enter your name.").max(200, "Keep it shorter."), phone: mobile, email, password: z.string().min(8, "Use at least 8 characters.") });

/** The first page of signing up. The second asks for their role, the same for Google and email. */
export function SignupForm() {
  const enter = useEnter();
  const [google, setGoogle] = useState(false);
  const signUp = useAction(firebaseAuthService.signUp, (_, v) => ({ title: "Account created", description: `We sent a link to ${v.email} to confirm your email.` }));
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(signupSchema), defaultValues: { name: "", phone: "", email: "", password: "" } });
  return (
    <div className="w-full max-w-[560px] animate-page-in">
      <h1>Create your free account</h1>
      <p className="mt-2 text-body">Find creators who fit your city and your budget.</p>
      <GoogleButton disabled={signUp.busy} onBusy={setGoogle} />
      <Or />
      <form noValidate className="grid items-start gap-x-4 gap-y-4.5 sm:grid-cols-2" onSubmit={handleSubmit((v) => signUp.run([v], enter))}>
        <Field id="name" label="Full name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
        </Field>
        <PhoneField field={register("phone")} error={errors.phone?.message} />
        <Field id="email" label="Work email" error={errors.email?.message}>
          <Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <PasswordInput id="password" placeholder="At least 8 characters" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
        </Field>
        <Button type="submit" className="mt-3 w-full sm:col-span-2" loading={signUp.busy} disabled={google}>Create account</Button>
      </form>
      <p className="mt-5 text-small text-muted-foreground">By creating an account, also with Google, you agree to our <Link href="/terms" className={textLink}>Terms</Link> and <Link href="/privacy" className={textLink}>Privacy policy</Link>.</p>
      <p className="mt-5 text-sm text-body">Already have an account? <SwitchLink to="/login">Log in</SwitchLink></p>
    </div>
  );
}

export function ForgotForm() {
  const [sentTo, setSentTo] = useState("");
  const send = useAction(firebaseAuthService.resetPassword);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email })), defaultValues: { email: "" } });
  if (sentTo)
    return (
      <div role="status" className={column}>
        <MailCheck className="size-8 text-primary" strokeWidth={1.5} /><h1 className="mt-5">Check your inbox</h1>
        <p className="mt-2 text-body">If {sentTo} has an account, a reset link is on its way.</p>
        <Button asChild variant="outline" className="mt-6"><Link href="/login">Back to log in</Link></Button>
      </div>
    );
  return (
    <div className={column}>
      <h1>Reset your password</h1>
      <p className="mt-2 text-body">Enter your email and we&apos;ll send you a link.</p>
      <form noValidate className="mt-7 space-y-5" onSubmit={handleSubmit((v) => send.run([v.email], () => setSentTo(v.email)))}>
        <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Button type="submit" className="w-full" loading={send.busy}>Send reset link</Button>
      </form>
      <p className="mt-6 text-sm"><Link href="/login" className={textLink}>Back to log in</Link></p>
    </div>
  );
}
