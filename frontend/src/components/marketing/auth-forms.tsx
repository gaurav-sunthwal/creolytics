"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Building2, MailCheck, Store } from "lucide-react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { z } from "zod";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appRole, roles } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { mobile } from "@/lib/mobile";
import { firebaseAuthService } from "@/lib/services/public";

const textLink = "focus-ring rounded font-medium text-primary underline-offset-4 hover:underline";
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
const after = (fallback: string) => {
  const next = new URLSearchParams(location.search).get("next");
  return next?.startsWith("/app/") ? next : fallback;
};

/** Signs in or signs up: Google accounts don't need to know which. */
function useGoogle() {
  const router = useRouter();
  const [newCompany, setNewCompany] = useState(false);
  const { run, busy } = useAction(firebaseAuthService.google);
  const start = () => run([], (r) => (r.newCompany ? setNewCompany(true) : router.push(after(roles[appRole].path))));
  return { newCompany, busy, button: (disabled: boolean) => <Button type="button" variant="outline" className="mt-7 w-full" loading={busy} disabled={disabled} onClick={start}><GoogleMark /> Continue with Google</Button> };
}

const companyFields = { type: z.enum(["Brand", "Agency"]), company: z.string().trim().min(2, "Enter your company name."), phone: mobile };

function CompanyType({ field, compact = false }: { field: UseFormRegisterReturn; compact?: boolean }) {
  return (
    <fieldset className={compact ? "flex min-w-0 items-center gap-4" : undefined}>
      <legend className={compact ? "sr-only" : "mb-1.5 text-sm font-medium"}>I work at</legend>
      {compact && <span aria-hidden className="text-sm font-medium max-sm:hidden">I work at</span>}
      <div className="grid flex-1 grid-cols-2 gap-3">
        {([["Brand", "A brand", Store], ["Agency", "An agency", Building2]] as const).map(([value, label, Icon]) => (
          <label key={value} className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 font-medium transition-colors hover:border-border-strong has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/40"><input type="radio" value={value} className="sr-only" {...field} /><Icon className="size-5 text-primary" strokeWidth={1.75} /> {label}</label>
        ))}
      </div>
    </fieldset>
  );
}

const PhoneField = ({ field, error, compact = false }: { field: UseFormRegisterReturn; error?: string; compact?: boolean }) => (
  <Field id="phone" label="Mobile number" className={compact ? "max-sm:col-span-full" : undefined} hint={compact ? undefined : "Shown faintly over your contact lists, so shared screenshots can be traced."} error={error}>
    <Input id="phone" type="tel" placeholder="10-digit mobile number" autoComplete="tel" aria-describedby={compact ? "phone-note" : undefined} aria-invalid={!!error} {...field} />
  </Field>
);

/** After a first Google sign-in: the things Google can't tell us. */
function CompanyStep() {
  const router = useRouter();
  const save = useAction(firebaseAuthService.setCompany);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object(companyFields)), defaultValues: { type: "Brand" as const, company: "", phone: "" } });
  return (
    <>
      <h1 className="text-[32px] leading-tight">Where do you work?</h1>
      <p className="mt-2 text-body">Your account is ready. Creators see this name when you send them an offer.</p>
      <form noValidate className="mt-7 space-y-5" onSubmit={handleSubmit((v) => save.run([v], () => router.push(after("/app"))))}>
        <CompanyType field={register("type")} />
        <Field id="company" label="Company name" error={errors.company?.message}><Input id="company" autoFocus autoComplete="organization" aria-invalid={!!errors.company} {...register("company")} /></Field>
        <PhoneField field={register("phone")} error={errors.phone?.message} />
        <Button type="submit" className="w-full" loading={save.busy}>Continue</Button>
      </form>
    </>
  );
}

export function LoginForm() {
  const router = useRouter();
  const open = () => router.push(after(roles[appRole].path));
  const google = useGoogle();
  const withEmail = useAction(firebaseAuthService.email);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ email, password: z.string().min(1, "Enter your password.") })), defaultValues: { email: "", password: "" } });
  if (google.newCompany) return <CompanyStep />;
  return (
    <>
      <h1>Welcome <em>back</em></h1>
      <p className="mt-2.5 text-body">Log in to manage your shortlists and campaigns.</p>
      {google.button(withEmail.busy)}
      <Or />
      <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => withEmail.run([v.email, v.password], open))}>
        <Field id="email" label="Email address" error={errors.email?.message}>
          <Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <div className="relative">
          <Field id="password" label="Password" error={errors.password?.message}>
            <PasswordInput id="password" placeholder="Enter your password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} />
          </Field>
          <Link href="/forgot-password" className={`${textLink} absolute top-0 right-0 text-sm`}>Forgot password?</Link>
        </div>
        <Button type="submit" className="mt-1 w-full text-base" loading={withEmail.busy} disabled={google.busy}>
          Log in {!withEmail.busy && <ArrowRight className="transition-transform group-hover/button:translate-x-1" />}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-body max-[360px]:text-[13px]">New to Creolytics? <Link href="/signup" className={textLink}>Sign up free</Link></p>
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
    async (v: z.infer<typeof signupSchema>) => void (await firebaseAuthService.signUp(v)),
    (_, v) => ({ title: `Welcome, ${v.name}`, description: `We sent a link to ${v.email} to confirm your email.` }),
  );
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(signupSchema), defaultValues: { type: "Brand" as const, company: "", phone: "", name: "", email: "", password: "" } });
  if (google.newCompany) return <CompanyStep />;
  return (
    <div data-signup="">
      <h1>Create your <em>free account</em></h1>
      {google.button(signUp.busy)}
      <Or />
      <form noValidate onSubmit={handleSubmit((v) => signUp.run([v], () => router.push(after("/app"))))}>
        <CompanyType compact field={register("type")} />
        <div className="grid grid-cols-2 gap-x-4 max-[360px]:grid-cols-1">
          <Field id="name" label="Your name" error={errors.name?.message}>
            <Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
          </Field>
          <Field id="company" label="Company name" error={errors.company?.message}>
            <Input id="company" autoComplete="organization" aria-invalid={!!errors.company} {...register("company")} />
          </Field>
          <Field id="email" label="Work email" className="max-sm:col-span-full" error={errors.email?.message}>
            <Input id="email" type="email" placeholder="you@company.com" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
          </Field>
          <PhoneField compact field={register("phone")} error={errors.phone?.message} />
          <Field id="password" className="col-span-full" label="Password" error={errors.password?.message}>
            <PasswordInput id="password" placeholder="At least 8 characters" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
          </Field>
        </div>
        <p id="phone-note" className="text-small text-body">Your mobile number appears on contact lists to help trace shared screenshots.</p>
        <Button type="submit" className="w-full" loading={signUp.busy} disabled={google.busy}>
          Create account {!signUp.busy && <ArrowRight className="transition-transform group-hover/button:translate-x-1" />}
        </Button>
      </form>
      <p className="text-center text-small text-muted-foreground">By creating an account, also with Google, you agree to our <Link href="/terms" className={textLink}>Terms</Link> and <Link href="/privacy" className={textLink}>Privacy policy</Link>.</p>
      <p className="text-center text-sm text-body">Already have an account? <Link href="/login" className={textLink}>Log in</Link></p>
    </div>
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
