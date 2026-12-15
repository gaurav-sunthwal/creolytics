"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, Loader2, Plus, TriangleAlert, X } from "lucide-react";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, CITIES, GENDERS, LANGUAGES } from "@/data/mock/options";
import { useAction } from "@/hooks/use-action";
import { day, num, pct } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";
import { cn } from "@/lib/utils";
import {
  CONTACT_TYPES, CONTENT_TYPES, PAYMENT_TYPES, RATE_KEYS, SOURCES, type ContactSource, type ContactType, type EntryDetail, type EntryInput, type Stats,
} from "@/types/portal";

const CONTACT_LABELS: Record<ContactType, [label: string, type: string, placeholder: string]> = {
  email: ["Email", "email", "name@gmail.com"],
  phone: ["Phone", "tel", "+91 98765 43210"],
  whatsapp: ["WhatsApp", "tel", "+91 98765 43210"],
  manager_name: ["Manager or agency name", "text", "Pixel Talent"],
  manager_email: ["Manager email", "email", "team@agency.in"],
  manager_phone: ["Manager phone", "tel", "+91"],
};
const STATES = ["Andhra Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

type Form = Required<Omit<EntryInput, "contacts" | "consent" | "rateCard">> & {
  contacts: Record<ContactType, { value: string; source: ContactSource }>;
  rateCard: Record<string, { min: string; max: string }>;
  consent: { given: "" | "yes" | "no"; date: string; method: string };
};

function toForm(e?: EntryDetail): Form {
  const contacts = Object.fromEntries(CONTACT_TYPES.map((t) => [t, { value: e?.status === "draft" ? (e.contacts[t] ?? "") : "", source: e?.contactSources[t] ?? "creator" }])) as Form["contacts"];
  const rateCard = Object.fromEntries(RATE_KEYS.map(([k]) => [k, { min: String(e?.rateCard[k]?.min ?? ""), max: String(e?.rateCard[k]?.max ?? "") }]));
  return {
    instagramUrl: e?.handle ? `https://www.instagram.com/${e.handle}/` : "", name: e?.name ?? "", youtubeUrl: e?.youtubeUrl ?? "", niches: e?.niches ?? [],
    subNiche: e?.subNiche ?? "", contentTypes: e?.contentTypes ?? [], languages: e?.languages ?? [], city: e?.city ?? "", state: e?.state ?? "", gender: e?.gender ?? "",
    paymentTypes: e?.paymentTypes ?? [], rateCard, collabs: e?.collabs ?? [], contacts, notes: e?.notes ?? "",
    consent: { given: e?.consent ? (e.consent.given ? "yes" : "no") : "", date: e?.consent?.date ?? "", method: e?.consent?.method ?? "" },
  };
}

/** Form → request body. After submit, contacts are write-only: an empty box means "unchanged", so it isn't sent. */
function toInput(f: Form, draft: boolean): EntryInput {
  const n = (s: string) => (s.trim() === "" ? null : Number(s));
  return {
    ...f,
    instagramUrl: f.instagramUrl.trim() || undefined,
    name: f.name.trim() || undefined,
    youtubeUrl: f.youtubeUrl.trim() || undefined,
    rateCard: Object.fromEntries(Object.entries(f.rateCard).map(([k, r]) => [k, { min: n(r.min), max: n(r.max) }])),
    collabs: f.collabs.filter((c) => c.brand.trim()),
    contacts: Object.fromEntries(CONTACT_TYPES.filter((t) => draft || f.contacts[t].value.trim()).map((t) => [t, f.contacts[t]])),
    consent: f.consent.given ? { given: f.consent.given === "yes", date: f.consent.date || null, method: f.consent.method } : undefined,
  };
}

export function AddCreator() {
  const editId = useSearchParams().get("edit");
  const entry = useQuery({ queryKey: ["entry", editId], queryFn: () => analystService.entry(editId!), enabled: !!editId });
  if (!editId) return <EntryForm />;
  return (
    <Loaded query={entry}>
      {(e) => ["draft", "changes"].includes(e.status) ? <EntryForm key={e.id} entry={e} /> : (
        <Panel><Empty icon={CircleCheck} title="This entry is with the admin" action={<Button asChild variant="outline"><Link href={`/analyst/entries/${e.id}`}>Open entry</Link></Button>}>To change it now, propose a correction from the entry page.</Empty></Panel>
      )}
    </Loaded>
  );
}

function EntryForm({ entry }: { entry?: EntryDetail }) {
  const router = useRouter();
  const [f, setF] = useState<Form>(() => toForm(entry));
  const [id, setId] = useState(entry?.id);
  const [dupes, setDupes] = useState<Partial<Record<"handle" | "email" | "phone", string>>>({});
  const [stats, setStats] = useState<Stats | "loading" | null>(null);
  const comments = entry?.fieldComments ?? {};
  const draft = !entry || entry.status === "draft";
  const guide = useQuery({ queryKey: ["guide"], queryFn: analystService.guide, staleTime: 5 * 60_000 });
  const niches = guide.data?.niches.length ? guide.data.niches : CATEGORIES;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggle = (k: "niches" | "contentTypes" | "languages" | "paymentTypes", v: string) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);

  // Checked when a field is left, not on every key: each check counts toward the analyst's daily limit.
  const check = async (key: "handle" | "email" | "phone", value: string) => {
    if (!value.trim()) return setDupes((d) => ({ ...d, [key]: undefined }));
    const r = await analystService.check({ [key]: value, exclude: id }).catch((e: Error) => ({ duplicate: true, message: e.message }));
    setDupes((d) => ({ ...d, [key]: r.duplicate ? r.message : undefined }));
  };
  const lookup = async (url: string) => {
    if (!url.trim()) return setStats(null);
    setStats("loading");
    const s = await analystService.stats(url).catch((e: Error) => ({ available: false as const, reason: "error" as const, message: e.message }));
    setStats(s);
    if (s.available && !f.name) set("name", s.name);
  };

  const save = useAction(async (submitAfter: boolean) => {
    const input = toInput(f, draft);
    let entryId = id;
    if (entryId) await analystService.update(entryId, input);
    else entryId = (await analystService.create(input)).id;
    setId(entryId);
    if (submitAfter) await analystService.submit(entryId);
    return { entryId, submitted: submitAfter };
  }, (r) => r.submitted ? { title: "Submitted for review", description: "An admin will check it. Contacts are now hidden, even from you." } : "Draft saved");
  const run = (submitAfter: boolean) => save.run([submitAfter], (r) => { if (r.submitted) router.push(`/analyst/entries/${r.entryId}`); else if (!entry) router.replace(`/analyst/add?edit=${r.entryId}`); });

  // Keyboard: Ctrl/⌘+S saves the draft, Ctrl/⌘+Enter submits.
  const form = useRef<HTMLFormElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || save.busy) return;
    if (e.key === "s") { e.preventDefault(); run(false); }
    if (e.key === "Enter") { e.preventDefault(); run(true); }
  };
  const blocked = !!(dupes.handle || dupes.email || dupes.phone);
  const note = (key: string) => comments[key] && <p className="mt-1.5 rounded-md bg-warning-soft px-2.5 py-1.5 text-small text-warning">Admin: {comments[key]}</p>;

  return (
    <>
      <PageHeader title={entry ? (entry.status === "changes" ? `Fix @${entry.handle}` : "Edit draft") : "Add creator"}>
        {entry?.status === "changes" ? "Fix what the admin marked, then submit again. Contact boxes are empty because saved contacts are hidden: type a value only to replace it." : "Paste the profile link first. Ctrl+S saves a draft, Ctrl+Enter submits."}
      </PageHeader>
      {entry?.reviewComment && <p className="mb-5 rounded-xl border bg-warning-soft px-5 py-3.5 text-small text-warning"><span className="font-medium">Admin comment:</span> {entry.reviewComment}</p>}
      <form ref={form} onKeyDown={onKey} onSubmit={(e) => { e.preventDefault(); run(true); }} noValidate className="grid items-start gap-5 xl:grid-cols-[360px_1fr]">
        <Panel title="Instagram" className="xl:sticky xl:top-20">
          <div className="space-y-4 p-5 pt-1">
            <Field id="instagramUrl" label="Profile link" error={dupes.handle}>
              <Input id="instagramUrl" autoFocus={!entry} autoComplete="off" placeholder="https://www.instagram.com/name" value={f.instagramUrl} aria-invalid={!!dupes.handle}
                onChange={(e) => set("instagramUrl", e.target.value)} onBlur={(e) => { void check("handle", e.target.value); void lookup(e.target.value); }} />
            </Field>
            {note("instagram_url")}
            <StatsCard stats={stats} />
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="Public profile" note="Brands see this once the entry is live.">
            <div className="grid gap-5 p-5 pt-1 sm:grid-cols-2">
              <Field id="name" label="Name"><Input id="name" value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
              <Field id="youtubeUrl" label="YouTube channel (optional)"><Input id="youtubeUrl" placeholder="https://youtube.com/@name" value={f.youtubeUrl} onChange={(e) => set("youtubeUrl", e.target.value)} /></Field>
              <Checks legend="Niches" className="sm:col-span-2" options={niches.map((n) => [n, n])} value={f.niches} onToggle={(v) => toggle("niches", v)} after={note("niches")} />
              <Field id="subNiche" label="Sub-niche"><Input id="subNiche" placeholder="Ethnic wear" value={f.subNiche} onChange={(e) => set("subNiche", e.target.value)} /></Field>
              <Field id="gender" label="Creator gender (optional)">
                <select id="gender" className="focus-ring h-10 w-full rounded-lg border bg-card px-3 text-sm" value={f.gender} onChange={(e) => set("gender", e.target.value)}>
                  <option value="">Not given</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}
                </select>
              </Field>
              <Checks legend="Content type" className="sm:col-span-2" options={CONTENT_TYPES} value={f.contentTypes} onToggle={(v) => toggle("contentTypes", v)} />
              <Checks legend="Languages" className="sm:col-span-2" options={LANGUAGES.map((l) => [l, l])} value={f.languages} onToggle={(v) => toggle("languages", v)} />
              <div>
                <Field id="city" label="City"><Input id="city" list="cities" autoComplete="off" value={f.city} onChange={(e) => set("city", e.target.value)} /></Field>
                <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>{note("city")}
              </div>
              <div>
                <Field id="state" label="State"><Input id="state" list="states" autoComplete="off" value={f.state} onChange={(e) => set("state", e.target.value)} /></Field>
                <datalist id="states">{STATES.map((s) => <option key={s} value={s} />)}</datalist>
              </div>
            </div>
          </Panel>

          <Panel title="Commercial" note="Shown to brands only after they unlock the creator.">
            <div className="space-y-5 p-5 pt-1">
              <Checks legend="Payment accepted" options={PAYMENT_TYPES} value={f.paymentTypes} onToggle={(v) => toggle("paymentTypes", v)} />
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Rate card in ₹ (optional ranges)</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {RATE_KEYS.map(([k, label]) => (
                    <div key={k} className="grid grid-cols-[90px_1fr_1fr] items-center gap-2">
                      <span className="text-small text-body">{label}</span>
                      {(["min", "max"] as const).map((side) => (
                        <Input key={side} aria-label={`${label} ${side === "min" ? "from" : "to"}`} type="number" min={0} inputMode="numeric" placeholder={side === "min" ? "From" : "To"}
                          value={f.rateCard[k][side]} onChange={(e) => set("rateCard", { ...f.rateCard, [k]: { ...f.rateCard[k], [side]: e.target.value } })} />
                      ))}
                    </div>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Past brand collaborations</legend>
                <div className="space-y-2">
                  {f.collabs.map((c, i) => (
                    <div key={i} className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
                      <Input aria-label="Brand" placeholder="Brand" value={c.brand} onChange={(e) => set("collabs", f.collabs.map((x, j) => (j === i ? { ...x, brand: e.target.value } : x)))} />
                      <Input aria-label="Post link" placeholder="Post link" value={c.link} onChange={(e) => set("collabs", f.collabs.map((x, j) => (j === i ? { ...x, link: e.target.value } : x)))} />
                      <Button type="button" variant="ghost" size="icon" aria-label="Remove collaboration" onClick={() => set("collabs", f.collabs.filter((_, j) => j !== i))}><X /></Button>
                    </div>
                  ))}
                  <Button type="button" size="sm" variant="outline" onClick={() => set("collabs", [...f.collabs, { brand: "", link: "" }])}><Plus /> Add collaboration</Button>
                </div>
              </fieldset>
            </div>
          </Panel>

          <Panel title="Contact" note={draft ? "Encrypted when saved. Hidden from you once you submit." : "Saved contacts are hidden. Type only to replace one."}>
            <div className="grid gap-5 p-5 pt-1 sm:grid-cols-2">
              {CONTACT_TYPES.map((t) => {
                const [label, type, placeholder] = CONTACT_LABELS[t];
                const dupKey = t === "email" ? "email" : t === "phone" || t === "whatsapp" ? "phone" : null;
                return (
                  <div key={t}>
                    <Field id={t} label={label} error={dupKey && f.contacts[t].value ? dupes[dupKey] : undefined}>
                      <div className="flex gap-2">
                        <Input id={t} type={type} autoComplete="off" className="flex-1" placeholder={entry?.contacts[t] && !draft ? entry.contacts[t] : placeholder} value={f.contacts[t].value}
                          onChange={(e) => set("contacts", { ...f.contacts, [t]: { ...f.contacts[t], value: e.target.value } })}
                          onBlur={(e) => dupKey && void check(dupKey, e.target.value)} />
                        {t !== "manager_name" && (
                          <select aria-label={`${label} source`} className="focus-ring h-10 rounded-lg border bg-card px-2 text-sm" value={f.contacts[t].source} onChange={(e) => set("contacts", { ...f.contacts, [t]: { ...f.contacts[t], source: e.target.value as ContactSource } })}>
                            {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </select>
                        )}
                      </div>
                    </Field>
                    {note(`contacts.${t}`)}
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Consent" note="Did the creator agree to be listed and contacted by brands?">
            <div className="grid gap-5 p-5 pt-1 sm:grid-cols-3">
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Creator agreed</legend>
                <div className="flex gap-2">
                  {(["yes", "no"] as const).map((v) => (
                    <label key={v} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
                      <input type="radio" name="consent" className="accent-primary" checked={f.consent.given === v} onChange={() => set("consent", { ...f.consent, given: v })} /> {v === "yes" ? "Yes" : "No"}
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field id="consentDate" label="Date"><Input id="consentDate" type="date" value={f.consent.date} onChange={(e) => set("consent", { ...f.consent, date: e.target.value })} /></Field>
              <Field id="consentMethod" label="How"><Input id="consentMethod" placeholder="Instagram DM, screenshot saved" value={f.consent.method} onChange={(e) => set("consent", { ...f.consent, method: e.target.value })} /></Field>
            </div>
            {note("consent")}
          </Panel>

          <Panel title="Notes for the reviewer">
            <div className="p-5 pt-1"><Textarea aria-label="Notes" value={f.notes} maxLength={4000} placeholder="Replies after 6 pm, prefers two-reel packages" onChange={(e) => set("notes", e.target.value)} /></div>
            <div className="flex flex-wrap items-center justify-end gap-3 border-t px-5 py-4">
              {blocked && <p className="mr-auto flex items-center gap-2 text-small text-destructive"><TriangleAlert className="size-4" /> Already in database — do not add.</p>}
              <Button type="button" variant="outline" loading={save.busy && save.busyWith?.[0] === false} disabled={save.busy} onClick={() => run(false)}>Save draft</Button>
              <Button type="submit" loading={save.busy && save.busyWith?.[0] === true} disabled={save.busy || blocked}>Submit for review</Button>
            </div>
          </Panel>
        </div>
      </form>
    </>
  );
}

function Checks({ legend, options, value, onToggle, className, after }: { legend: string; options: readonly (readonly [string, string])[]; value: string[]; onToggle: (v: string) => void; className?: string; after?: React.ReactNode }) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <label key={v} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover has-checked:bg-secondary has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
            <input type="checkbox" className="accent-primary" checked={value.includes(v)} onChange={() => onToggle(v)} /> {label}
          </label>
        ))}
      </div>
      {after}
    </fieldset>
  );
}

function StatsCard({ stats }: { stats: Stats | "loading" | null }) {
  if (!stats) return <p className="rounded-lg bg-subtle p-4 text-small text-body">Followers, engagement and recent posts load from Instagram when you leave the link box.</p>;
  if (stats === "loading") return <p role="status" className="flex items-center gap-2 text-small font-medium text-primary"><Loader2 className="size-4 animate-spin" /> Loading public stats…</p>;
  if (!stats.available)
    return (
      <p role="alert" className={cn("flex gap-2.5 rounded-lg p-3.5 text-small", stats.reason === "not_found" ? "bg-destructive-soft text-destructive" : "bg-warning-soft text-warning")}>
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        <span>{stats.message}{stats.reason === "not_business" && " You can still submit; the entry is marked stats unavailable."}</span>
      </p>
    );
  return (
    <div>
      <p className="font-medium">{stats.name}</p><p className="text-small text-muted-foreground">@{stats.handle}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 border-t pt-4">
        {[["Followers", num(stats.followers)], ["Engagement", pct(stats.engagementRate)], ["Avg views, last 12", num(stats.avgViews)], ["Last post", stats.lastPostAt ? day(stats.lastPostAt) : "None"]].map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>
        ))}
      </dl>
    </div>
  );
}
