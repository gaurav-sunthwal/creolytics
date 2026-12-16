"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { State } from "@/lib/home";
import { AGES, readShare, type SharedAudience } from "@/lib/share";
import { cn } from "@/lib/utils";

type Rate = "reel" | "story" | "post";
type Data = {
  state: State; handle: string; name: string; category: string; categories: string[]; city: string; stateName: string; gender: string; languages: string[]; about: string; paymentTypes: string[];
  rates: Partial<Record<Rate, number | null>>; typicalRates: Partial<Record<Rate, { min: number; max: number }>>; contacts: Record<string, string>; audience: SharedAudience; audienceSource: string | null; agreed: boolean; comment: string | null;
};
const RATES: [Rate, string][] = [["reel", "One reel"], ["story", "One story"], ["post", "One photo post"]];
const PAY: [string, string][] = [["paid", "Money"], ["barter", "Free product"], ["performance", "A share of sales"]];
const LANGUAGES = ["Hindi", "English", "Marathi", "Tamil", "Telugu", "Bengali", "Kannada", "Malayalam", "Gujarati", "Punjabi"];
const select = "focus-ring h-11 w-full rounded-lg border border-border-strong bg-card px-3 text-[15px]";

export function Profile() {
  const query = useQuery({ queryKey: ["profile"], queryFn: () => api<Data>("/creator/profile") });
  return <Loaded query={query}>{(data) => <Form key={data.state} data={data} />}</Loaded>;
}

function Picks({ legend, options, value, onChange }: { legend: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, label]) => {
          const on = value.includes(v);
          return <button key={v} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== v) : [...value, v])} className={cn("focus-ring touch-target min-h-9 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover", on && "bg-primary text-white hover:bg-primary-hover")}>{label}</button>;
        })}
      </div>
    </fieldset>
  );
}

const s = (n?: number | null) => (n == null ? "" : String(n));

function Form({ data: d }: { data: Data }) {
  const router = useRouter();
  const [f, setF] = useState({ name: d.name, category: d.category, city: d.city, stateName: d.stateName, gender: d.gender, languages: d.languages, about: d.about, paymentTypes: d.paymentTypes, email: "", phone: "", agreed: d.agreed });
  const [rates, setRates] = useState<Record<string, string>>(Object.fromEntries(RATES.map(([k]) => [k, s(d.rates[k])])));
  const a = d.audience;
  const [women, setWomen] = useState(s(a.women));
  const [men, setMen] = useState(s(a.men));
  const [ages, setAges] = useState<Record<string, string>>(Object.fromEntries(AGES.map((k) => [k, s(a.ages?.[k])])));
  const [cities, setCities] = useState([...(a.cities ?? []).map((c) => ({ name: c.name, pct: s(c.pct) })), { name: "", pct: "" }].slice(0, 5));
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const fresh = d.state === "draft" || d.state === "changes";
  const save = useAction(
    async () => {
      const typed = { rates, women, men, ages, cities };
      const filled = [...Object.values(rates), women, men, ...Object.values(ages), ...cities.flatMap((c) => [c.name, c.pct])].some((x) => x.trim());
      const { rates: r, audience } = filled ? readShare(typed) : { rates: {}, audience: {} };
      return api<{ state: State }>("/creator/profile", { method: "PUT", json: { ...f, rates: r, ...(d.audienceSource !== "instagram" && { audience }) } });
    },
    (r) => (!fresh ? "Profile saved" : r.state === "live" ? { title: "You're live", description: "Brands can find you in Discover now." } : { title: "Sent for a check", description: "A person on our team will look at it. We'll tell you here." }),
  );
  // An analyst's or our AI's category may not be on today's list any more.
  const categories = d.categories.includes(f.category) || !f.category ? d.categories : [f.category, ...d.categories];
  return (
    <>
      <PageHeader title={fresh ? "Finish your profile" : "My profile"}>@{d.handle}. {fresh ? "This is what brands search by and see." : "Changes show up for brands straight away."}</PageHeader>
      {d.comment && <p className="mb-5 rounded-2xl bg-warning-soft px-5 py-4 text-warning"><span className="font-medium">Our team asks:</span> {d.comment}</p>}
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.run([], () => fresh && router.push("/home")); }}>
        <Panel title="Your prices" note="Brands filter by the price of one reel. You can always agree something else in a deal.">
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-3">
            {RATES.map(([k, label]) => {
              const t = d.typicalRates[k];
              return <Field key={k} id={`r-${k}`} label={`${label}, in rupees`} hint={t && `Usual for your size: ${inr(t.min)} to ${inr(t.max)}`}><Input id={`r-${k}`} inputMode="numeric" autoComplete="off" maxLength={14} value={rates[k]} onChange={(e) => setRates({ ...rates, [k]: e.target.value })} /></Field>;
            })}
            <div className="sm:col-span-3"><Picks legend="You work for" options={PAY} value={f.paymentTypes} onChange={(paymentTypes) => set({ paymentTypes })} /></div>
          </div>
        </Panel>

        <Panel title="Where brands can reach you" note="Only a brand that pays to open your profile, or agrees a deal with you, sees this.">
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <Field id="email" label="Work email" hint={d.contacts.email && `Saved: ${d.contacts.email}. Type here only to change it.`}><Input id="email" type="email" required={!d.contacts.email} autoComplete="email" maxLength={320} value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
            <Field id="phone" label="Phone, if you like" hint={d.contacts.phone && `Saved: ${d.contacts.phone}. Type here only to change it.`}><Input id="phone" type="tel" autoComplete="tel" maxLength={30} value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
          </div>
        </Panel>

        <Panel title="About you">
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <Field id="name" label="Name"><Input id="name" required maxLength={100} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field id="category" label="Main category"><select id="category" required className={select} value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="" disabled>Pick one</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field id="city" label="City you live in"><Input id="city" required autoComplete="address-level2" maxLength={60} value={f.city} onChange={(e) => set({ city: e.target.value })} /></Field>
            <Field id="state" label="State"><Input id="state" autoComplete="address-level1" maxLength={60} value={f.stateName} onChange={(e) => set({ stateName: e.target.value })} /></Field>
            <Field id="gender" label="Gender"><select id="gender" className={select} value={f.gender} onChange={(e) => set({ gender: e.target.value })}><option value="">Rather not say</option>{["Female", "Male", "Non-binary"].map((g) => <option key={g}>{g}</option>)}</select></Field>
            <div className="sm:col-span-2"><Picks legend="Languages you post in" options={[...new Set([...LANGUAGES, ...f.languages])].map((l) => [l, l])} value={f.languages} onChange={(languages) => set({ languages })} /></div>
            <Field id="about" label="What you post" className="sm:col-span-2" hint="Two sentences are enough. No links or contacts here."><Textarea id="about" rows={3} maxLength={600} value={f.about} onChange={(e) => set({ about: e.target.value })} /></Field>
          </div>
        </Panel>

        {d.audienceSource === "instagram" ? (
          <Panel title="Your audience" note="Read from Instagram with your permission, so brands can trust it. See it in My report." />
        ) : (
          <Panel title="Your audience" note="Optional, but brands ask for it first. In Instagram: your profile, Professional dashboard, then your followers. Scroll down for gender, age and cities.">
            <div className="space-y-5 px-5 pb-5">
              <div className="grid max-w-md grid-cols-2 gap-4">
                <Field id="women" label="Women, %"><Input id="women" inputMode="decimal" autoComplete="off" maxLength={6} value={women} onChange={(e) => setWomen(e.target.value)} /></Field>
                <Field id="men" label="Men, %"><Input id="men" inputMode="decimal" autoComplete="off" maxLength={6} value={men} onChange={(e) => setMen(e.target.value)} /></Field>
              </div>
              <fieldset>
                <legend className="text-sm font-medium">Ages, %</legend>
                <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-7">
                  {AGES.map((k) => <div key={k}><label htmlFor={`a-${k}`} className="text-small text-body">{k}</label><Input id={`a-${k}`} inputMode="decimal" autoComplete="off" maxLength={6} value={ages[k]} onChange={(e) => setAges({ ...ages, [k]: e.target.value })} /></div>)}
                </div>
              </fieldset>
              <fieldset className="max-w-md space-y-2">
                <legend className="mb-2 text-sm font-medium">Top cities</legend>
                {cities.map((c, i) => {
                  const change = (patch: Partial<typeof c>) => setCities(cities.map((x, n) => (n === i ? { ...x, ...patch } : x)));
                  return <div key={i} className="grid grid-cols-[1fr_6rem] gap-3"><Input aria-label={`City ${i + 1}`} placeholder="City" autoComplete="off" maxLength={60} value={c.name} onChange={(e) => change({ name: e.target.value })} /><Input aria-label={`City ${i + 1}, percent`} placeholder="%" inputMode="decimal" autoComplete="off" maxLength={6} value={c.pct} onChange={(e) => change({ pct: e.target.value })} /></div>;
                })}
                {cities.length < 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setCities([...cities, { name: "", pct: "" }])}><Plus /> Add a city</Button>}
              </fieldset>
            </div>
          </Panel>
        )}

        <label className="flex cursor-pointer items-start gap-3 py-1 text-body">
          <input type="checkbox" required checked={f.agreed} onChange={(e) => set({ agreed: e.target.checked })} className="focus-ring mt-1 size-5 shrink-0 cursor-pointer rounded accent-primary" />
          <span>This is my account, or I manage it. Creolytics may list it, with my public Instagram numbers and what I filled in here, for brands that use Creolytics.</span>
        </label>
        <Button type="submit" size="lg" loading={save.busy}>{fresh ? "Publish my profile" : "Save changes"}</Button>
      </form>
    </>
  );
}
