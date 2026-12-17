"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AtSign, MailCheck } from "lucide-react";
import { PasswordInput } from "@/components/password-input";
import { Field } from "@/components/field";
import { Empty, PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { firebaseEnabled } from "@/lib/firebase";
import { useInstagramUrl } from "@/lib/home";
import { finishInstagram, logIn, openInstagram, resetPassword, signUp, withGoogle, type Me } from "@/lib/session";

const textLink = "focus-ring rounded font-medium text-primary underline-offset-4 hover:underline";

/** Sign up and log in are one form: only the words and the name field differ. */
export function AuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const queries = useQueryClient();
  const instagram = useInstagramUrl();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const signup = mode === "signup";
  const open = (me: Me) => { queries.setQueryData(["session"], me); router.push("/home"); };
  const google = useMutation({ mutationFn: withGoogle, onSuccess: open });
  const email = useMutation({ mutationFn: () => (signup ? signUp(f.name.trim(), f.email.trim(), f.password) : logIn(f.email.trim(), f.password)), onSuccess: open });
  const error = google.error ?? email.error;
  const busy = google.isPending || email.isPending;
  return (
    <div>
      <div className="space-y-3">
        {instagram.data?.url && <Button type="button" size="lg" className="w-full" disabled={busy} onClick={() => openInstagram(instagram.data.url!)}><AtSign /> Continue with Instagram</Button>}
        {firebaseEnabled && <Button type="button" size="lg" variant="outline" className="w-full" loading={google.isPending} disabled={busy} onClick={() => google.mutate()}>Continue with Google</Button>}
      </div>
      {(firebaseEnabled || instagram.data?.url) && <div className="my-6 flex items-center gap-4 text-small text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or with email</div>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); google.reset(); email.mutate(); }}>
        {signup && <Field id="name" label="Your name"><Input id="name" required autoComplete="name" maxLength={100} value={f.name} onChange={set("name")} /></Field>}
        <Field id="email" label="Email"><Input id="email" type="email" placeholder="you@company.com" required autoComplete="email" maxLength={320} value={f.email} onChange={set("email")} /></Field>
        <Field id="password" label="Password" hint={signup ? "At least 8 characters" : undefined}><PasswordInput id="password" required minLength={signup ? 8 : undefined} autoComplete={signup ? "new-password" : "current-password"} value={f.password} onChange={set("password")} /></Field>
        {error && <p role="alert" className="text-small text-destructive">{error.message}</p>}
        <Button type="submit" size="lg" variant={instagram.data?.url ? "outline" : "default"} className="w-full" loading={email.isPending} disabled={busy}>{signup ? "Create a free account" : "Log in"}</Button>
      </form>
      <p className="mt-5 flex flex-wrap justify-between gap-3 text-small text-body">
        {signup ? <span>Already joined? <Link href="/login" className={textLink}>Log in</Link></span> : <><span>New here? <Link href="/" className={textLink}>Join free</Link></span><Link href="/forgot-password" className={textLink}>Forgot password?</Link></>}
      </p>
    </div>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const send = useMutation({ mutationFn: () => resetPassword(email.trim()) });
  if (send.isSuccess)
    return (
      <div role="status">
        <MailCheck className="size-8 text-primary" strokeWidth={1.5} /><h1 className="mt-5 text-[32px] leading-tight">Check your inbox</h1>
        <p className="mt-2 text-body">If {email} has an account, a reset link is on its way.</p>
        <Button asChild variant="outline" className="mt-6"><Link href="/login">Back to log in</Link></Button>
      </div>
    );
  return (
    <>
      <h1 className="text-[32px] leading-tight">Reset your password</h1>
      <p className="mt-2 text-body">Enter your email and we&apos;ll send you a link. If you joined with Instagram or Google, there is no password: use that button instead.</p>
      <form className="mt-7 space-y-5" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <Field id="email" label="Email"><Input id="email" type="email" placeholder="you@company.com" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Button type="submit" className="w-full" loading={send.isPending}>Send reset link</Button>
      </form>
      <p className="mt-6 text-small"><Link href="/login" className={textLink}>Back to log in</Link></p>
    </>
  );
}

/** Where Instagram sends people back. The code works once, so this runs once, even when React renders twice. */
export function InstagramReturn({ params }: { params: string }) {
  const router = useRouter();
  const queries = useQueryClient();
  const run = useQuery({
    queryKey: ["instagram-return", params], staleTime: Infinity, retry: false,
    queryFn: async () => {
      await finishInstagram(new URLSearchParams(params));
      void queries.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "instagram-return" });
      router.replace("/home");
      return true;
    },
  });
  if (run.error) return <div role="alert" className="rounded-2xl border bg-card"><Empty title="Instagram isn't connected" action={<Button asChild><Link href="/home">Go back</Link></Button>}>{run.error.message}</Empty></div>;
  return <div><p role="status" className="mb-6 text-lead text-body">Reading your Instagram account. This can take up to a minute.</p><PageSkeleton /></div>;
}
