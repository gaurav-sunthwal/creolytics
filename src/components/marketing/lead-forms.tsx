"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Field } from "@/components/field";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { day } from "@/lib/format";
import { leadService } from "@/lib/services/public";
import { cn } from "@/lib/utils";

const person = { name: z.string().trim().min(2, "Enter your name."), email: z.email("Enter a valid email address.") };

function Sent({ title, text, onAgain }: { title: string; text: string; onAgain: () => void }) {
  return (
    <motion.div role="status" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease }} className="flex min-h-96 flex-col items-center justify-center rounded-2xl border bg-card p-8 text-center">
      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", duration: 0.6, bounce: 0.4, delay: 0.1 }} className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-7" /></motion.span>
      <h2 className="mt-6 text-2xl">{title}</h2><p className="mt-2 max-w-sm text-body">{text}</p>
      <p className="mt-2 text-small text-muted-foreground">This is a demo site, so nothing was sent.</p>
      <Button variant="outline" className="mt-6" onClick={onAgain}>Send another</Button>
    </motion.div>
  );
}

const contactSchema = z.object({ ...person, message: z.string().trim().min(10, "Write at least a short sentence.").max(2000, "Keep it under 2,000 characters.") });

export function ContactForm() {
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(contactSchema), defaultValues: { name: "", email: "", message: "" } });
  const send = useAction(leadService.submit);
  if (sent) return <Sent title="Message received" text="We reply within one working day." onAgain={() => setSent(false)} />;
  return (
    <form noValidate className="space-y-5 rounded-2xl border bg-card p-6 sm:p-8" onSubmit={handleSubmit((v) => send.run(["contact", v], () => { reset(); setSent(true); }))}>
      <Field id="name" label="Name" error={errors.name?.message}><Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} /></Field>
      <Field id="email" label="Email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
      <Field id="message" label="Message" error={errors.message?.message}><Textarea id="message" className="min-h-36" aria-invalid={!!errors.message} {...register("message")} /></Field>
      <Button type="submit" className="w-full" loading={send.busy}>Send message</Button>
    </form>
  );
}

const SLOTS = ["11:00 am", "12:30 pm", "3:00 pm", "4:30 pm"];
const iso = (d: Date) => d.toLocaleDateString("en-CA");
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return iso(d); };
const demoSchema = z.object({
  ...person,
  company: z.string().trim().min(2, "Enter your company name."),
  date: z.string().min(1, "Pick a date.").refine((d) => d >= tomorrow(), "Pick a date from tomorrow onwards.").refine((d) => ![0, 6].includes(new Date(`${d}T00:00`).getDay()), "We take calls Monday to Friday."),
  time: z.string().min(1, "Pick a time."),
  brief: z.string().max(1000, "Keep it under 1,000 characters."),
});

export function DemoForm() {
  const [booked, setBooked] = useState<{ date: string; time: string }>();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(demoSchema), defaultValues: { name: "", email: "", company: "", date: "", time: "", brief: "" } });
  const send = useAction(leadService.submit);
  if (booked) return <Sent title="Demo requested" text={`${day(`${booked.date}T00:00`)} at ${booked.time} IST. We'll confirm by email.`} onAgain={() => setBooked(undefined)} />;
  return (
    <form noValidate className="grid gap-5 rounded-2xl border bg-card p-6 sm:grid-cols-2 sm:p-8" onSubmit={handleSubmit((v) => send.run(["demo", v], () => { reset(); setBooked(v); }))}>
      <Field id="name" label="Name" error={errors.name?.message}><Input id="name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} /></Field>
      <Field id="company" label="Company" error={errors.company?.message}><Input id="company" autoComplete="organization" aria-invalid={!!errors.company} {...register("company")} /></Field>
      <Field id="email" label="Work email" error={errors.email?.message} className="sm:col-span-2"><Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} /></Field>
      <Field id="date" label="Date" error={errors.date?.message} className="sm:col-span-2"><Input id="date" type="date" aria-invalid={!!errors.date} {...register("date")} /></Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">Time (IST)</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{SLOTS.map((t) => <label key={t} className={cn("flex h-11 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium transition-colors hover:border-border-strong has-checked:border-primary has-checked:bg-secondary has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/40", errors.time && "border-destructive")}><input type="radio" value={t} className="sr-only" {...register("time")} />{t}</label>)}</div>
        {errors.time && <p role="alert" className="mt-1.5 text-small text-destructive">{errors.time.message}</p>}
      </fieldset>
      <Field id="brief" label="What are you planning? (optional)" error={errors.brief?.message} className="sm:col-span-2"><Textarea id="brief" placeholder="Ten skincare creators in Maharashtra, around ₹15,000 each" {...register("brief")} /></Field>
      <Button type="submit" className="sm:col-span-2" loading={send.busy}>Request demo</Button>
    </form>
  );
}
