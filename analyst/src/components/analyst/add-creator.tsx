"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { AtSign, CircleCheck, Loader2, TriangleAlert } from "lucide-react";
import { Controller, useForm, type DefaultValues } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { Field } from "@/components/field";
import { Gauge } from "@/components/gauge";
import { ease } from "@/components/motion";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CITIES, CITY_INFO, GENDERS, LANGUAGES } from "@/data/mock/options";
import { useAction } from "@/hooks/use-action";
import { num, pct } from "@/lib/format";
import { parseHandle } from "@/lib/instagram";
import { analystService } from "@/lib/services/analyst";
import type { Creator, Gender, Profile } from "@/types";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the creator's name."),
  category: z.string().min(1, "Choose a category."),
  city: z.string().min(1, "Choose a city."),
  gender: z.string().min(1, "Choose one."),
  languages: z.array(z.string()).min(1, "Pick at least one language."),
  ratePerReel: z.number("Enter the rate the creator quoted.").positive("Enter the rate the creator quoted."),
  // An empty box means the creator gave no story rate.
  ratePerStory: z.number().min(0, "Enter 0 or more.").or(z.nan()),
  email: z.union([z.literal(""), z.email("Check this email address.")]),
  phone: z.string(),
  dmProof: z.string().trim().min(5, "Say where the creator confirmed the rates."),
  notes: z.string().max(400, "Keep it under 400 characters."),
}).refine((v) => v.email || v.phone.trim(), { path: ["email"], message: "Add an email or a phone number." });
type Values = z.infer<typeof schema>;

// The rates start empty. NaN would reach the number inputs and log a warning.
const blank: DefaultValues<Values> = { name: "", category: "", city: "", gender: "", languages: [], email: "", phone: "", dmProof: "", notes: "" };

export function AddCreator() {
  const search = useSearchParams();
  const editId = search.get("edit");
  const start = search.get("handle") ?? "";
  const entry = useQuery({ queryKey: ["entry", editId], queryFn: () => analystService.entry(editId!), enabled: !!editId });
  if (!editId) return <AddForm key={start} start={start} />;
  return (
    <Loaded query={entry}>
      {(c) =>
        ["changes", "rejected"].includes(c.status) ? <AddForm key={c.id} entry={c} /> : (
          <Panel><Empty icon={CircleCheck} title={`${c.name} is with the admin`} action={<Button asChild variant="outline"><Link href="/analyst/entries">My entries</Link></Button>}>You can edit it again only if changes are requested.</Empty></Panel>
        )
      }
    </Loaded>
  );
}

/** `start` is a handle passed on from a look-up. */
function AddForm({ entry, start }: { entry?: Creator; start?: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(start ? `https://www.instagram.com/${start}` : "");
  const [urlError, setUrlError] = useState("");
  const typed = entry?.handle ?? parseHandle(url);
  // Waits for a pause in typing, so half a handle is never looked up.
  const [handle, setHandle] = useState<string | null>(entry?.handle ?? null);
  useEffect(() => {
    const timer = setTimeout(() => setHandle(typed), 400);
    return () => clearTimeout(timer);
  }, [typed]);

  const twin = useQuery({ queryKey: ["handle", handle], queryFn: () => analystService.checkHandle(handle!), enabled: !!handle && !entry });
  const duplicate = !entry && typed === handle ? twin.data : null;
  // "static" because saving refreshes every other query, and each lookup costs a credit.
  const lookup = useQuery({ queryKey: ["profile", handle], queryFn: () => analystService.fetchProfile(handle!), enabled: !!handle && !entry && twin.data === null, staleTime: "static" });
  const profile: Profile | undefined = entry ?? (typed && typed === handle && !duplicate ? lookup.data : undefined);
  const failed = !!typed && typed === handle && !duplicate && lookup.isError && !lookup.isFetching;
  const fetching = !!typed && !duplicate && !profile && !entry && !failed;

  const { register, control, handleSubmit, reset, setValue, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: entry ? { ...blank, ...entry, ratePerStory: entry.ratePerStory || undefined } : blank,
  });
  const found = lookup.data;
  useEffect(() => {
    if (!found || entry) return;
    setValue("name", found.name, { shouldValidate: true });
    toast.success("Profile data filled in", { id: "profile", description: "Now add what the creator told you." });
  }, [found, entry, setValue]);

  const add = useAction(analystService.add, () => ({ title: "Creator submitted", description: "It is now pending admin approval." }));
  const resubmit = useAction(analystService.resubmit, () => ({ title: "Creator sent again", description: "It is back in the approval queue." }));

  const submit = handleSubmit(
    (v) => {
      if (!typed || duplicate || !profile) return setUrlError(duplicate ? "This creator is already in the database." : failed ? "The profile data didn't load. Try again." : typed ? "Wait for the profile data to load." : "Paste a profile link, such as https://www.instagram.com/name");
      const details = { ...v, gender: v.gender as Gender, phone: v.phone.trim(), tier: CITY_INFO[v.city].tier, ratePerStory: Number.isNaN(v.ratePerStory) ? 0 : v.ratePerStory };
      const done = () => {
        // Next keeps this page in memory, so clear it for the next creator.
        reset(blank);
        setUrl("");
        router.push("/analyst/entries");
      };
      if (entry) return resubmit.run([entry.id, details], done);
      add.run([{ ...profile, ...details, handle: typed, isRising: (profile.followerGrowth30d ?? 0) >= 8 && profile.followers < 300_000 }], done);
    },
    () => { if (!typed) setUrlError("Paste a profile link, such as https://www.instagram.com/name"); toast.error("Some details are missing", { description: "Fix the fields marked in red." }); },
  );

  const select = (name: "category" | "city" | "gender", label: string, options: string[]) => (
    <Field id={name} label={label} error={errors[name]?.message}>
      <Controller control={control} name={name} render={({ field }) => (
        <Select value={field.value} onValueChange={field.onChange}>
          <SelectTrigger id={name} ref={field.ref} className="w-full" aria-invalid={!!errors[name]}><SelectValue placeholder="Choose one" /></SelectTrigger>
          <SelectContent position="popper" className="max-h-72">{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
        </Select>
      )} />
    </Field>
  );
  const input = (name: "name" | "email" | "phone" | "dmProof", label: string, props: React.ComponentProps<typeof Input> & { hint?: string; wide?: boolean } = {}) => {
    const { hint, wide, ...rest } = props;
    return <Field id={name} label={label} hint={hint} error={errors[name]?.message} className={wide ? "sm:col-span-2" : undefined}><Input id={name} aria-invalid={!!errors[name]} {...rest} {...register(name)} /></Field>;
  };
  const rate = (name: "ratePerReel" | "ratePerStory", label: string, placeholder: string) => (
    <Field id={name} label={label} error={errors[name]?.message}><Input id={name} type="number" min={0} inputMode="numeric" placeholder={placeholder} aria-invalid={!!errors[name]} {...register(name, { valueAsNumber: true })} /></Field>
  );

  return (
    <>
      <PageHeader title={entry ? `Fix ${entry.name}` : "Add creator"}>{entry ? "Correct the details, then send it back for approval." : "Paste a profile link, then add what the creator told you in DMs."}</PageHeader>
      {entry?.reviewComment && <p className="mb-5 rounded-xl border bg-warning-soft px-5 py-3.5 text-small text-warning"><span className="font-medium">Admin comment:</span> {entry.reviewComment}</p>}
      <form onSubmit={submit} noValidate className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
        <Panel title="Instagram profile" className="xl:sticky xl:top-20">
          <div className="space-y-5 p-5 pt-1">
            {entry ? <p className="flex items-center gap-2 rounded-lg bg-subtle px-3.5 py-3 font-medium"><AtSign className="size-4 text-muted-foreground" /> {entry.handle}</p> : (
              <Field id="url" label="Profile link" error={urlError || (url.trim() && !typed ? "This isn't a profile link. Post and reel links don't work here." : undefined)}>
                <Input id="url" value={url} autoComplete="off" placeholder="https://www.instagram.com/name" aria-invalid={!!urlError || !!duplicate} onChange={(e) => { setUrl(e.target.value); setUrlError(""); }} />
              </Field>
            )}
            <AnimatePresence mode="wait" initial={false}>
              {duplicate ? (
                <motion.div key="dup" role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease }} className="flex gap-3 rounded-lg bg-warning-soft p-3.5 text-small text-warning">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  <p><span className="font-semibold">@{typed} is already in the database.</span> {duplicate.mine ? <>You added this creator. <Link href="/analyst/entries" className="font-medium underline">See it in My entries</Link>.</> : "Another analyst added this creator, so try a different profile."}</p>
                </motion.div>
              ) : failed ? (
                <motion.div key="failed" role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease }} className="space-y-3 rounded-lg bg-warning-soft p-3.5 text-small text-warning">
                  <p className="flex gap-3"><TriangleAlert className="mt-0.5 size-4 shrink-0" /> {lookup.error?.message}</p>
                  <Button type="button" size="sm" variant="outline" onClick={() => void lookup.refetch()}>Try again</Button>
                </motion.div>
              ) : fetching ? (
                <motion.div key="wait" role="status" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="space-y-4">
                  <p className="flex items-center gap-2 text-small font-medium text-primary"><Loader2 className="size-4 animate-spin" /> Fetching profile…</p>
                  <div className="flex items-center gap-3"><Skeleton className="size-11 rounded-full" /><div className="space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div></div>
                  <Skeleton className="h-32 w-full rounded-xl" />
                  <div className="grid grid-cols-2 gap-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
                </motion.div>
              ) : profile ? (
                <motion.div key="ready" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
                  <div className="flex items-center gap-3"><Avatar name={profile.name} className="size-11 text-sm" /><div><p className="font-medium">{profile.name}</p><p className="text-small text-muted-foreground">@{typed}</p></div></div>
                  {profile.qualityScore === null ? <p className="my-4 text-small text-muted-foreground">Instagram does not share fake followers or growth, so this profile has no quality score.</p> : <div className="my-4 flex justify-center"><Gauge value={profile.qualityScore} /></div>}
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 border-t pt-4">
                    {[["Followers", num(profile.followers)], ["Posts", num(profile.posts)], ["Avg reel views", num(profile.avgReelViews)], ["Engagement", pct(profile.engagementRate)], ["Fake followers", pct(profile.fakeFollowerPct)], ["30-day growth", pct(profile.followerGrowth30d)]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>)}
                  </dl>
                </motion.div>
              ) : (
                <motion.p key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-lg bg-subtle p-4 text-small text-body">Followers, posts, reel views and engagement fill in by themselves.</motion.p>
              )}
            </AnimatePresence>
          </div>
        </Panel>

        <Panel title="Details from the creator" note="What they told you directly.">
          <div className="grid gap-5 p-5 pt-1 sm:grid-cols-2">
            {input("name", "Name", { wide: true })}
            {select("category", "Category", CATEGORIES)}
            {select("city", "City", CITIES)}
            {select("gender", "Gender", GENDERS)}
            <Controller control={control} name="languages" render={({ field }) => (
              <fieldset className="sm:col-span-2">
                <legend className="mb-2 text-sm font-medium">Languages</legend>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGES.map((l) => {
                    const on = field.value.includes(l);
                    return <button key={l} type="button" aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== l) : [...field.value, l])} className="focus-ring touch-target min-h-9 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover aria-pressed:bg-secondary aria-pressed:text-primary">{l}</button>;
                  })}
                </div>
                {errors.languages && <p role="alert" className="mt-1.5 text-small text-destructive">{errors.languages.message}</p>}
              </fieldset>
            )} />
            {rate("ratePerReel", "Rate per reel (₹)", "25000")}
            {rate("ratePerStory", "Rate per story (₹)", "8000")}
            {input("email", "Email", { type: "email", placeholder: "name@email.com" })}
            {input("phone", "Phone", { type: "tel", placeholder: "+91" })}
            {input("dmProof", "DM proof", { wide: true, placeholder: "Rates quoted on 12 Dec, screenshot saved", hint: "Admins check this before they approve." })}
            <Field id="notes" label="Internal notes" className="sm:col-span-2" error={errors.notes?.message}><Textarea id="notes" placeholder="Prefers two-reel packages, replies after 6 pm" {...register("notes")} /></Field>
          </div>
          <div className="flex justify-end border-t px-5 py-4"><Button type="submit" loading={add.busy || resubmit.busy} disabled={!!duplicate}>{entry ? "Send for approval" : "Submit for approval"}</Button></div>
        </Panel>
      </form>
    </>
  );
}
