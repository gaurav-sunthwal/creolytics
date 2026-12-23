"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, AtSign, MailCheck } from "lucide-react";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/field";
import { Empty, PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseEnabled } from "@/lib/firebase";
import { useInstagramUrl } from "@/lib/home";
import { chooseInstagram, finishConnect, logIn, openInstagram, resetPassword, signUp, withGoogle, type InstagramPick, type Me } from "@/lib/session";

const textLink = "focus-ring rounded font-medium text-primary underline-offset-4 hover:underline";

/** Google's own mark. Their rules don't allow other colours. */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" aria-hidden className="size-5">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** The page they were sent to log in from, such as a chat opened from WhatsApp. Only our own pages. */
function nextPage() {
  const next = new URLSearchParams(location.search).get("next");
  return next && /^\/(messages|campaigns|deals)\b/.test(next) ? next : "/home";
}

/** Sign up and log in are one form: only the words and the name field differ. */
export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const queries = useQueryClient();
  const instagram = useInstagramUrl();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const signup = mode === "signup";
  const open = (me: Me) => { queries.setQueryData(["session"], me); router.push(nextPage()); };
  const google = useMutation({ mutationFn: withGoogle, onSuccess: open });
  const email = useMutation({ mutationFn: () => (signup ? signUp(f.name.trim(), f.email.trim(), f.password) : logIn(f.email.trim(), f.password)), onSuccess: open });
  const error = google.error ?? email.error;
  const busy = google.isPending || email.isPending;
  return (
    <div>
      <div className="space-y-3">
        {instagram.isPending && <Button type="button" variant="outline" className="w-full" size="lg" loading>Checking Instagram…</Button>}
        {instagram.isError && <Button type="button" size="lg" variant="outline" className="w-full" onClick={() => void instagram.refetch()}>Retry Instagram sign-in</Button>}
        {instagram.data?.url && <Button type="button" size="lg" className="w-full" disabled={busy} onClick={() => openInstagram(instagram.data.url!)}><AtSign /> Continue with Instagram</Button>}
        {firebaseEnabled && <Button type="button" size="lg" variant="outline" className="w-full" loading={google.isPending} disabled={busy} onClick={() => google.mutate()}><GoogleMark /> Continue with Google</Button>}
      </div>
      {(firebaseEnabled || instagram.data?.url) && <div className="my-5 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or continue with email</div>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); google.reset(); email.mutate(); }}>
        {signup && <Field id="name" label="Your name"><Input id="name" required autoComplete="name" maxLength={100} value={f.name} onChange={set("name")} /></Field>}
        <Field id="email" label="Email address"><Input id="email" type="email" placeholder="you@example.com" required autoComplete="email" maxLength={320} value={f.email} onChange={set("email")} /></Field>
        <div className="relative">
          <Field id="password" label="Password"><PasswordInput id="password" placeholder={signup ? "At least 8 characters" : "Enter your password"} required minLength={signup ? 8 : undefined} autoComplete={signup ? "new-password" : "current-password"} value={f.password} onChange={set("password")} /></Field>
          {!signup && <Link href="/forgot-password" className={`${textLink} absolute top-0 right-0 text-sm`}>Forgot password?</Link>}
        </div>
        {error && <p role="alert" className="text-small text-destructive">{error.message}</p>}
        <Button type="submit" size="lg" variant={instagram.data?.url ? "outline" : "default"} className="w-full" loading={email.isPending} disabled={busy}>{signup ? "Create a free account" : "Log in"} {!email.isPending && <ArrowRight className="transition-transform group-hover/button:translate-x-1" />}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-body">
        {signup ? <>Already joined? <Link href="/login" className={textLink}>Log in</Link></> : <>New here? <Link href="/" className={textLink}>Join free</Link></>}
      </p>
    </div>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const send = useMutation({ mutationFn: () => resetPassword(email.trim()) });
  if (send.isSuccess)
    return (
      <div role="status" className="text-center">
        <MailCheck className="mx-auto size-8 text-primary" strokeWidth={1.5} /><h1 className="mt-5 text-[32px] leading-tight">Check your inbox</h1>
        <p className="mt-2 text-body">If {email} has an account, a reset link is on its way.</p>
        <Button asChild variant="outline" className="mt-6"><Link href="/login">Back to log in</Link></Button>
      </div>
    );
  return (
    <>
      <h1 className="text-[32px] leading-tight">Reset your password</h1>
      <p className="mt-2 text-body">Enter your email and we&apos;ll send you a link. If you joined with Instagram or Google, there is no password: use that button instead.</p>
      <form className="mt-7 space-y-5" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <Field id="email" label="Email"><Input id="email" type="email" placeholder="you@example.com" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Button type="submit" className="w-full" loading={send.isPending}>Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-sm"><Link href="/login" className={textLink}>Back to log in</Link></p>
    </>
  );
}

/** Where Instagram and Google send people back. The code works once, so this runs once, even when React renders twice. */
export function ConnectReturn({ params }: { params: string }) {
  const router = useRouter();
  const queries = useQueryClient();
  const run = useQuery({
    queryKey: ["instagram-return", params], staleTime: Infinity, retry: false,
    queryFn: async () => {
      const { pick } = await finishConnect(new URLSearchParams(params));
      if (pick) return pick;
      void queries.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "instagram-return" });
      router.replace("/home");
      return null;
    },
  });
  if (run.error) return <div role="alert"><Empty title="Nothing was connected" action={<Button asChild><Link href="/home">Go back</Link></Button>}>{run.error.message}</Empty></div>;
  if (run.data) return <PickInstagram pick={run.data} />;
  return <div><p role="status" className="mb-6 text-lead text-body">Reading your account. This can take up to a minute.</p><PageSkeleton /></div>;
}

/** Facebook shared these Instagram accounts. Nothing is connected until the creator picks one. */
function PickInstagram({ pick }: { pick: InstagramPick }) {
  const router = useRouter();
  const queries = useQueryClient();
  const choose = useMutation({
    mutationFn: (id: string) => chooseInstagram(pick.ticket, id),
    onSuccess: () => {
      void queries.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "instagram-return" });
      router.replace("/home");
    },
  });
  return (
    <div>
      <h1>Which Instagram account?</h1>
      <p className="mt-1 text-body">Facebook shared {pick.accounts.length === 1 ? "this account" : `${pick.accounts.length} accounts`}. Pick the one to connect. Nothing is connected until you do.</p>
      <ul className="mt-5 space-y-2">
        {pick.accounts.map((a) => (
          <li key={a.id}>
            <button type="button" disabled={choose.isPending} onClick={() => choose.mutate(a.id)} className="focus-ring flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors hover:bg-muted disabled:opacity-60">
              {a.picture
                // eslint-disable-next-line @next/next/no-img-element -- Instagram's own link, which expires; not worth optimising
                ? <img src={a.picture} alt="" className="size-10 shrink-0 rounded-full object-cover" />
                : <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted font-medium">{a.handle[0]?.toUpperCase()}</span>}
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">@{a.handle}</span>{a.name && <span className="block truncate text-small text-body">{a.name}</span>}</span>
              <span className="text-small font-medium text-primary">{choose.isPending && choose.variables === a.id ? "Connecting…" : "Connect"}</span>
            </button>
          </li>
        ))}
      </ul>
      {choose.error && <p role="alert" className="mt-4 text-small text-destructive">{choose.error.message}</p>}
      <p className="mt-5 text-small text-body">Not here? Go back, connect again, and tick that account&apos;s Page when Facebook asks. <Link href="/home" className="font-medium underline">Go back</Link></p>
    </div>
  );
}
