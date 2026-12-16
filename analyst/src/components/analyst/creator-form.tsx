"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Plus, X } from "lucide-react";
import { Field } from "@/components/field";
import { Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CITIES, GENDERS, LANGUAGES } from "@/data/mock/options";
import { useAction } from "@/hooks/use-action";
import { ago, day, full, num, pct } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";
import { CONTACT_TYPES, CONTENT_TYPES, PAYMENT_TYPES, RATE_KEYS, SOURCES, type ContactSource, type ContactType, type EntryDetail, type EntryInput } from "@/types/portal";

const CONTACT_LABELS: Record<ContactType, [label: string, type: string, placeholder: string]> = {
  email: ["Email", "email", "name@gmail.com"],
  phone: ["Phone", "tel", "+91 98765 43210"],
  whatsapp: ["WhatsApp", "tel", "+91 98765 43210"],
  manager_name: ["Manager or agency name", "text", "Pixel Talent"],
  manager_email: ["Manager email", "email", "team@agency.in"],
  manager_phone: ["Manager phone", "tel", "+91"],
};
const STATES = ["Andhra Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Odisha", "Punjab", "Rajasthan", "Tamil Nadu", "Telangana", "Uttar Pradesh", "Uttarakhand", "West Bengal"];
const CHOOSE = "focus-ring h-11 w-full rounded-lg border border-input bg-card px-3";

type Form = Required<Omit<EntryInput, "contacts" | "consent" | "rateCard" | "instagramUrl">> & {
  contacts: Record<ContactType, { value: string; source: ContactSource }>;
  rateCard: Record<string, { min: string; max: string }>;
  consent: { given: "" | "yes" | "no"; date: string; method: string };
};

function toForm(e: EntryDetail): Form {
  return {
    name: e.name, summary: e.summary, category: e.category, youtubeUrl: e.youtubeUrl ?? "", niches: e.niches.filter((n) => n !== e.category), subNiche: e.subNiche,
    contentTypes: e.contentTypes, languages: e.languages, city: e.city, state: e.state, gender: e.gender, paymentTypes: e.paymentTypes, collabs: e.collabs, notes: e.notes,
    rateCard: Object.fromEntries(RATE_KEYS.map(([k]) => [k, { min: String(e.rateCard[k]?.min ?? ""), max: String(e.rateCard[k]?.max ?? "") }])),
    // Saved contacts are hidden, so the boxes start empty and a typed value replaces the saved one.
    contacts: Object.fromEntries(CONTACT_TYPES.map((t) => [t, { value: "", source: "creator" }])) as Form["contacts"],
    consent: { given: e.consent ? (e.consent.given ? "yes" : "no") : "", date: e.consent?.date ?? "", method: e.consent?.method ?? "" },
  };
}

/** Sends only what changed, so saving never overwrites something another person or a job just updated. */
function toInput(f: Form, saved: Form): EntryInput {
  const n = (s: string) => (s.trim() === "" ? null : Number(s));
  const all = {
    ...f,
    name: f.name.trim() || undefined,
    category: f.category || undefined,
    niches: [f.category, ...f.niches].filter(Boolean),
    rateCard: Object.fromEntries(Object.entries(f.rateCard).map(([k, r]) => [k, { min: n(r.min), max: n(r.max) }])),
    collabs: f.collabs.filter((c) => c.brand.trim()),
    contacts: Object.fromEntries(CONTACT_TYPES.filter((t) => f.contacts[t].value.trim()).map((t) => [t, f.contacts[t]])),
    consent: f.consent.given ? { given: f.consent.given === "yes", date: f.consent.date || null, method: f.consent.method } : undefined,
  };
  return Object.fromEntries(Object.entries(all).filter(([k]) => JSON.stringify(f[k as keyof Form]) !== JSON.stringify(saved[k as keyof Form]))) as EntryInput;
}

const GUESS = "Our estimate. Change it if you know better.";

/** Every detail of a creator, already filled in. Anything can be changed except the platform's own numbers. */
export function CreatorForm({ e, onDirty }: { e: EntryDetail; onDirty?: (dirty: boolean) => void }) {
  const saved = toForm(e);
  const [f, setF] = useState(saved);
  const guide = useQuery({ queryKey: ["guide"], queryFn: analystService.guide, staleTime: 5 * 60_000 });
  const categories = guide.data?.categories ?? [];
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  useEffect(() => { onDirty?.(dirty); return () => onDirty?.(false); }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggle = (k: "niches" | "contentTypes" | "languages" | "paymentTypes", v: string) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);
  const back = e.status === "changes";
  const save = useAction(async (resubmit: boolean) => {
    if (dirty) await analystService.update(e.id, toInput(f, saved));
    if (resubmit) await analystService.resubmit(e.id);
    // Typed contacts are hidden from here on.
    setF((x) => ({ ...x, contacts: saved.contacts }));
    return resubmit;
  }, (resubmit) => (resubmit ? { title: "Sent back to the admin" } : "Changes saved"));
  const run = () => { if (!save.busy && (dirty || back)) save.run([back]); };
  const note = (key: string) => e.fieldComments[key] && <p className="mt-1.5 rounded-md bg-warning-soft px-2.5 py-1.5 text-small text-warning">Admin: {e.fieldComments[key]}</p>;
  const guess = (key: string) => (e.estimated?.includes(key) ? GUESS : undefined);
  const locked = e.status === "rejected" || e.status === "inactive";

  return (
    <form
      noValidate className="min-w-0" onSubmit={(ev) => { ev.preventDefault(); run(); }}
      onKeyDown={(ev) => { if ((ev.ctrlKey || ev.metaKey) && (ev.key === "s" || ev.key === "Enter")) { ev.preventDefault(); run(); } }}
    >
      <fieldset disabled={locked} className="min-w-0 space-y-5">
        <legend className="sr-only">Creator details</legend>
        <Panel title="Public profile" note="Filled in from their profile. Brands see this once the creator is live.">
          <div className="grid gap-5 p-5 pt-1 sm:grid-cols-2">
            <div><Field id="name" label="Name"><Input id="name" value={f.name} onChange={(ev) => set("name", ev.target.value)} /></Field>{note("name")}</div>
            <div>
              <Field id="category" label="Category" hint={!e.category && e.ai?.category ? `The AI suggests ${e.ai.category}, but wasn't sure.` : undefined}>
                <select id="category" className={CHOOSE} value={f.category} onChange={(ev) => set("category", ev.target.value)}>
                  {!saved.category && <option value="">Choose a category</option>}
                  {[...new Set([saved.category, ...categories])].filter(Boolean).map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              {note("category")}
            </div>
            <Field id="summary" label="About" className="sm:col-span-2"><Textarea id="summary" value={f.summary} maxLength={1000} onChange={(ev) => set("summary", ev.target.value)} /></Field>
            <Checks legend="Also posts about" className="sm:col-span-2" options={[...new Set([...f.niches, ...categories])].filter((c) => c !== f.category).map((c) => [c, c])} value={f.niches} onToggle={(v) => toggle("niches", v)} max={7} />
            <Field id="subNiche" label="Topic"><Input id="subNiche" maxLength={100} placeholder="Ethnic wear" value={f.subNiche} onChange={(ev) => set("subNiche", ev.target.value)} /></Field>
            <Field id="gender" label="Creator gender (optional)" hint={guess("gender")}>
              <select id="gender" className={CHOOSE} value={f.gender} onChange={(ev) => set("gender", ev.target.value)}><option value="">Not given</option>{GENDERS.map((g) => <option key={g}>{g}</option>)}</select>
            </Field>
            <Checks legend="Content type" className="sm:col-span-2" options={CONTENT_TYPES} value={f.contentTypes} onToggle={(v) => toggle("contentTypes", v)} />
            <Checks legend="Languages" className="sm:col-span-2" options={[...new Set([...LANGUAGES, ...saved.languages])].map((l) => [l, l])} value={f.languages} onToggle={(v) => toggle("languages", v)} max={12} />
            <div>
              <Field id="city" label="City" hint={f.city ? guess("city") : "Not in their profile. Add it if you know it."}><Input id="city" list="cities" maxLength={60} autoComplete="off" value={f.city} onChange={(ev) => set("city", ev.target.value)} /></Field>
              <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>{note("city")}
            </div>
            <div>
              <Field id="state" label="State" hint={guess("state")}><Input id="state" list="states" maxLength={60} autoComplete="off" value={f.state} onChange={(ev) => set("state", ev.target.value)} /></Field>
              <datalist id="states">{STATES.map((s) => <option key={s} value={s} />)}</datalist>
            </div>
            {e.platform !== "youtube" && <Field id="youtubeUrl" label="YouTube channel (optional)" className="sm:col-span-2"><Input id="youtubeUrl" maxLength={300} placeholder="https://youtube.com/@name" value={f.youtubeUrl} onChange={(ev) => set("youtubeUrl", ev.target.value)} /></Field>}
          </div>
        </Panel>

        <Panel title="Contact" note="Found in their bio, video descriptions and their manager's profile. Hidden once saved: type only to add or replace one.">
          {e.website && <p className="px-5 pb-4 text-small text-body">Anything missing? Check the <a href={e.website} target="_blank" rel="noreferrer" className="focus-ring inline-flex items-center gap-1 rounded font-medium text-primary underline-offset-4 hover:underline">link in their profile <ExternalLink className="size-3.5" /></a></p>}
          <div className="grid gap-5 p-5 pt-1 sm:grid-cols-2">
            {CONTACT_TYPES.map((t) => {
              const [label, type, placeholder] = CONTACT_LABELS[t];
              const has = e.contacts[t];
              return (
                <div key={t}>
                  <Field id={t} label={label} hint={has ? `Saved: ${has}${e.contactSources[t] === "bio" ? ", from public profiles" : ""}` : undefined}>
                    <div className="flex gap-2">
                      <Input id={t} type={type} autoComplete="off" maxLength={320} className="flex-1" placeholder={has ? "Type to replace" : placeholder} value={f.contacts[t].value} onChange={(ev) => set("contacts", { ...f.contacts, [t]: { ...f.contacts[t], value: ev.target.value } })} />
                      {f.contacts[t].value && t !== "manager_name" && (
                        <select aria-label={`${label} source`} className="focus-ring h-11 rounded-lg border border-input bg-card px-2 text-sm" value={f.contacts[t].source} onChange={(ev) => set("contacts", { ...f.contacts, [t]: { ...f.contacts[t], source: ev.target.value as ContactSource } })}>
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

        <Panel title="Commercial" note="Platforms don't share this, so we fill in estimates. Replace them with what the creator tells you.">
          <div className="space-y-5 p-5 pt-1">
            <Checks legend="Payment accepted" hint={guess("paymentTypes")} options={PAYMENT_TYPES} value={f.paymentTypes} onToggle={(v) => toggle("paymentTypes", v)} />
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Rate card in ₹</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {RATE_KEYS.map(([k, label]) => (
                  <div key={k} className="grid grid-cols-[90px_1fr_1fr] items-center gap-2">
                    <span className="text-small text-body">{label}{e.estimated?.includes(`rate.${k}`) && <span className="block text-xs text-muted-foreground">Estimate</span>}</span>
                    {(["min", "max"] as const).map((side) => (
                      <Input key={side} aria-label={`${label} ${side === "min" ? "from" : "to"}`} type="number" min={0} inputMode="numeric" placeholder={side === "min" ? "From" : "To"}
                        value={f.rateCard[k][side]} onChange={(ev) => set("rateCard", { ...f.rateCard, [k]: { ...f.rateCard[k], [side]: ev.target.value } })} />
                    ))}
                  </div>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Past brand collaborations</legend>
              {e.estimated?.includes("collabs") && <p className="mb-2 text-small text-muted-foreground">Found in their sponsored posts. Check and correct them.</p>}
              <div className="space-y-2">
                {f.collabs.map((c, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
                    <Input aria-label="Brand" placeholder="Brand" value={c.brand} onChange={(ev) => set("collabs", f.collabs.map((x, j) => (j === i ? { ...x, brand: ev.target.value } : x)))} />
                    <Input aria-label="Post link" placeholder="Post link" value={c.link} onChange={(ev) => set("collabs", f.collabs.map((x, j) => (j === i ? { ...x, link: ev.target.value } : x)))} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove collaboration" onClick={() => set("collabs", f.collabs.filter((_, j) => j !== i))}><X /></Button>
                  </div>
                ))}
                <Button type="button" size="sm" variant="outline" onClick={() => set("collabs", [...f.collabs, { brand: "", link: "" }])}><Plus /> Add collaboration</Button>
              </div>
            </fieldset>
          </div>
        </Panel>

        <Panel title="Consent" note="Only if you spoke to the creator: did they agree to be listed and contacted by brands?">
          <div className="grid gap-5 p-5 pt-1 sm:grid-cols-3">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Creator agreed</legend>
              <div className="flex gap-2">
                {(["yes", "no"] as const).map((v) => (
                  <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
                    <input type="radio" name="consent" className="accent-primary" checked={f.consent.given === v} onChange={() => set("consent", { ...f.consent, given: v })} /> {v === "yes" ? "Yes" : "No"}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field id="consentDate" label="Date"><Input id="consentDate" type="date" value={f.consent.date} onChange={(ev) => set("consent", { ...f.consent, date: ev.target.value })} /></Field>
            <Field id="consentMethod" label="How"><Input id="consentMethod" maxLength={200} placeholder="Instagram DM, screenshot saved" value={f.consent.method} onChange={(ev) => set("consent", { ...f.consent, method: ev.target.value })} /></Field>
          </div>
          {e.fieldComments.consent && <div className="px-5 pb-5">{note("consent")}</div>}
        </Panel>

        <Panel title="Notes for the admin"><div className="p-5 pt-1"><Textarea aria-label="Notes" value={f.notes} maxLength={4000} placeholder="Replies after 6 pm, prefers two-reel packages" onChange={(ev) => set("notes", ev.target.value)} /></div></Panel>
      </fieldset>
      <div className="sticky bottom-4 z-10 mt-5 flex items-center justify-end gap-2 rounded-2xl border bg-card p-3 shadow-float">
        <p className="mr-auto pl-2 text-small text-muted-foreground">{locked ? "This creator can't be changed any more." : dirty ? "You have unsaved changes." : "Everything is saved."}</p>
        <Button type="button" variant="ghost" disabled={!dirty || save.busy} onClick={() => setF(saved)}>Undo</Button>
        <Button type="submit" disabled={locked || (!dirty && !back)} loading={save.busy}>{back ? "Send back to admin" : "Save changes"}</Button>
      </div>
    </form>
  );
}

function Checks({ legend, options, value, onToggle, className, max, hint }: { legend: string; hint?: string; options: readonly (readonly [string, string])[]; value: string[]; onToggle: (v: string) => void; className?: string; max?: number }) {
  return (
    <fieldset className={className}>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <label key={v} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover has-checked:bg-secondary has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
            <input type="checkbox" className="accent-primary" checked={value.includes(v)} disabled={!value.includes(v) && !!max && value.length >= max} onChange={() => onToggle(v)} /> {label}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-small text-muted-foreground">{hint}</p>}
    </fieldset>
  );
}

/** The platform's numbers. Read-only: typed numbers would be guesses. */
export function FetchedNumbers({ e }: { e: EntryDetail }) {
  const m = e.metrics;
  const rows: [string, React.ReactNode][] = [
    [e.platform === "youtube" ? "Subscribers" : "Followers", num(e.followers)], ["Posts", full(e.posts)],
    ["Median views", num(m ? m.medianViews : e.avgReelViews)], ["Average views", num(m ? m.averageViews : e.avgReelViews)],
    ["Engagement", pct(e.engagementRate)], ["Score", e.qualityScore === null ? "Not scored" : `${e.qualityScore} / 100`], ["Posts a week", m ? m.postsPerWeek : "N/A"], ["Last post", m?.lastPostedAt ? day(m.lastPostedAt) : "N/A"],
  ];
  return (
    <Panel title={e.name || `@${e.handle}`} note={`@${e.handle}`} actions={e.profileUrl && <a href={e.profileUrl} target="_blank" rel="noreferrer" className="focus-ring inline-flex items-center gap-1.5 rounded text-small font-medium text-primary underline-offset-4 hover:underline">Profile <ExternalLink className="size-3.5" /></a>}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 border-t p-5">
        {rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>)}
      </dl>
      {m && !m.enough && <p className="px-5 pb-5 text-small text-warning">Not enough recent videos to work out views.</p>}
      {m?.report?.checks?.some((x) => x.ok === false) && (
        <div className="border-t p-5">
          <p className="text-sm font-medium">Audience warnings</p>
          <ul className="mt-1.5 space-y-1 text-small text-body">{m.report.checks.filter((x) => x.ok === false).map((x) => <li key={x.label}>{x.text}</li>)}</ul>
        </div>
      )}
      {!!m?.outliers.length && (
        <div className="border-t p-5">
          <p className="text-sm font-medium">Viral posts</p>
          <ul className="mt-1.5 space-y-1 text-small">{m.outliers.map((o) => <li key={o.at + o.url}><a href={o.url} target="_blank" rel="noreferrer" className="focus-ring rounded text-primary underline-offset-4 hover:underline">{num(o.views)} views, {day(o.at)}</a></li>)}</ul>
        </div>
      )}
      <p className="border-t px-5 py-3 text-small text-muted-foreground">{e.statsAt ? `From ${e.platform === "youtube" ? "YouTube" : "Instagram"}, ${ago(e.statsAt).toLowerCase()}. ` : ""}Numbers update by themselves and can&apos;t be typed.</p>
    </Panel>
  );
}
