"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueries } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { Channel } from "@/components/badges";
import { ChannelDashboard } from "@/components/channel-dashboard";
import { useSession } from "@/components/app-provider";
import { Columns } from "@/components/charts";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { SeeAsBrand } from "@/components/preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { day, full, inr, num } from "@/lib/format";
import { useHome, type State } from "@/lib/home";
import { PLATFORMS, setPlatform, type Platform } from "@/lib/platform";
import { AGES, country, readShare, type Overview, type SharedAudience } from "@/lib/share";
import { cn } from "@/lib/utils";

type Rate = "reel" | "story" | "post" | "youtube";
export type Data = {
  platform: Platform; state: State; handle: string; name: string; category: string; categories: string[]; city: string; stateName: string; gender: string; languages: string[]; about: string; paymentTypes: string[];
  rates: Partial<Record<Rate, number | null>>; typicalRates: Partial<Record<Rate, { min: number; max: number }>>; contacts: Record<string, string>; audience: SharedAudience; audienceSource: string | null; audienceChecked: boolean; agreed: boolean; comment: string | null;
  connected: boolean; checkedAt: string | null; requestedAt: string | null;
  avatar: string | null; bio: string | null; posts: number | null; engagementRate: number | null; medianViews: number | null;
  growth: number | null; statsAt: number | null; facts: Record<string, string | number | null>;
  recentPosts: { label: string; views: number | null; likes: number | null; comments: number | null; url?: string }[];
  followers: number | null; overview: Overview | null;
};
export const RATES: Record<Platform, [Rate, string][]> = { instagram: [["reel", "One reel"], ["story", "One story"], ["post", "One photo post"]], youtube: [["youtube", "One video"]] };
const AUDIENCE_HINT: Record<Platform, string> = {
  instagram: "Optional, but brands ask for it first. In Instagram: your profile, Professional dashboard, then your followers. Scroll down for gender, age and cities.",
  youtube: "Optional, but brands ask for it first. In YouTube Studio: Analytics, then Audience. Or connect with Google in Settings and we read age and gender for you.",
};
export const PAY: [string, string][] = [["paid", "Money"], ["barter", "Free product"], ["performance", "A share of sales"]];
const LANGUAGES = ["Hindi", "English", "Marathi", "Tamil", "Telugu", "Bengali", "Kannada", "Malayalam", "Gujarati", "Punjabi"];
const select = "focus-ring h-11 w-full rounded-lg border border-border-strong bg-card px-3 text-[15px]";

/** One page for every platform on the login: what we read from the platforms, read-only, then what only the creator can tell us. */
function pending(d?: Data) {
  return !!d?.connected && !!d.requestedAt && (!d.checkedAt || d.checkedAt < d.requestedAt) && Date.now() - Date.parse(d.requestedAt) < 120_000;
}

export function Profile() {
  const home = useHome();
  const listed = PLATFORM_LIST.filter((p) => LISTED.includes(home.data?.platforms[p]?.state as State));
  const queries = useQueries({ queries: listed.map((p) => ({ queryKey: ["profile", p], queryFn: () => api<Data>(`/creator/profile?platform=${p}`), refetchInterval: (q: { state: { data?: Data } }) => pending(q.state.data) ? 3000 : false })) });
  if (home.data && !listed.length) return <><PageHeader title="My profile" /><Panel title="Connect an account first" note="Your profile appears here once your Instagram or YouTube is connected."><div className="px-5 pb-5"><Button asChild><Link href="/home">Connect an account</Link></Button></div></Panel></>;
  const failed = queries.find((q) => q.error);
  const all = queries.map((q) => q.data).filter((x): x is Data => !!x);
  const loading = !home.data || all.length < listed.length;
  const query = { data: loading ? undefined : all, error: home.error ?? failed?.error ?? null, isFetching: queries.some((q) => q.isFetching), refetch: () => queries.forEach((q) => void q.refetch()) };
  return <Loaded query={query}>{(list) => <Form key={list.map((x) => x.platform+x.handle+x.state).join()} list={list} missing={PLATFORM_LIST.filter((p) => !listed.includes(p))} />}</Loaded>;
}

const LISTED: State[] = ["draft", "checking", "changes", "live", "hidden"];
const PLATFORM_LIST: Platform[] = ["instagram", "youtube"];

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

type Typed = { rates: Record<string, string>; women: string; men: string; ages: Record<string, string>; cities: { name: string; pct: string }[] };
const typedFrom = (d: Data): Typed => ({
  rates: Object.fromEntries(RATES[d.platform].map(([k]) => [k, s(d.rates[k])])),
  women: d.connected ? "" : s(d.audience.women), men: d.connected ? "" : s(d.audience.men), ages: d.connected ? {} : Object.fromEntries(AGES.map((k) => [k, s(d.audience.ages?.[k])])),
  cities: d.connected && d.platform === "instagram" ? [] : [...(d.audience.cities ?? []).map((c) => ({ name: c.name, pct: s(c.pct) })), { name: "", pct: "" }].slice(0, 5),
});
const STATE_LABEL: Partial<Record<State, string>> = { draft: "Not published yet", checking: "Being checked", changes: "Needs a change", live: "Live in Discover", hidden: "Hidden from brands" };

function Form({ list, missing }: { list: Data[]; missing: Platform[] }) {
  const router = useRouter();
  const { data: me } = useSession();
  const d = list.find(x => x.state === "live") ?? list[0]; // Personal details and contacts are the same on every platform.
  const [f, setF] = useState({ name: d.name, category: d.category, city: d.city, stateName: d.stateName, gender: d.gender, languages: d.languages, about: d.about, paymentTypes: d.paymentTypes, email: "", phone: "", agreed: list.every((x) => x.agreed) });
  const [typed, setTyped] = useState<Record<string, Typed>>(Object.fromEntries(list.map((x) => [x.platform, typedFrom(x)])));
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const edit = (p: Platform, patch: Partial<Typed>) => setTyped({ ...typed, [p]: { ...typed[p], ...patch } });
  const fresh = list.some((x) => x.state === "draft" || x.state === "changes");
  const [saved, setSaved] = useState(() => JSON.stringify([f, typed]));
  const dirty = JSON.stringify([f, typed]) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  const save = useAction(
    async () => {
      const channels: Partial<Record<Platform, { rates: Record<string, number>; audience?: SharedAudience }>> = {};
      for (const x of list) {
        const t = typed[x.platform];
        const filled = [...Object.values(t.rates), t.women, t.men, ...Object.values(t.ages), ...t.cities.flatMap((c) => [c.name, c.pct])].some((v) => v.trim());
        const { rates, audience } = filled ? readShare(t) : { rates: {}, audience: {} };
        channels[x.platform] = { rates, ...(Object.keys(audience).length ? { audience } : {}) };
      }
      return api<{ state: State }>("/creator/profile/all", { method: "PUT", json: { ...f, channels } });
    },
    (r) => (!fresh ? "Profile saved" : r.state === "live" ? { title: "You're live", description: "Brands can find you in Discover now." } : { title: "Sent for a check", description: "A person on our team will look at it. We'll tell you here." }),
  );
  // An analyst's or our AI's category may not be on today's list any more.
  const categories = d.categories.includes(f.category) || !f.category ? d.categories : [f.category, ...d.categories];
  const comments = list.filter((x) => x.comment);
  return (
    <>
      <PageHeader title={fresh ? "Finish your profile" : "Profile"} actions={<>
        {fresh && list.length === 1 && <Button asChild variant="ghost"><Link href="/onboarding">Finish by chatting</Link></Button>}
        {!fresh && <Button asChild variant="outline"><Link href="/media-kit">Edit media kit</Link></Button>}
        <SeeAsBrand />
      </>}>
        {fresh ? "Check your name, category and city, then add a work email. Prices and extra details can wait." : "One profile for both channels. Public: name, category, city, bio and public stats. After a brand unlocks you: rates, audience and insights. Only after you both agree on a deal: email and phone."}
      </PageHeader>
      {comments.map((x) => <p key={x.platform} className="mb-5 rounded-2xl bg-warning-soft px-5 py-4 text-warning"><span className="font-medium">Our team asks about your {PLATFORMS[x.platform].label}:</span> {x.comment}</p>)}

      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.run([], () => { setSaved(JSON.stringify([f, typed])); if (fresh) router.push("/home"); }); }}>
        <Panel title="Channels" note="Imported from each platform. Handles and follower counts can't be edited here.">
          <ul className="divide-y border-t">
            {list.map((x) => (
              <li key={x.platform} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                <Channel platform={x.platform} handle={x.handle} className="min-w-0 flex-1 text-[15px] text-foreground" />
                <span className="text-small text-body"><span className="font-mono tabular-nums">{x.followers == null ? "Not known" : full(x.followers)}</span> {PLATFORMS[x.platform].followers}</span>
                <span className="text-small text-body">{STATE_LABEL[x.state] ?? x.state}</span>
              </li>
            ))}
            {missing.map((p) => (
              <li key={p} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-body">
                <span className="w-24 font-medium text-foreground">{PLATFORMS[p].label}</span>
                <span className="min-w-0 flex-1">Optional · Add later in Settings</span>
                <Button type="button" variant="outline" size="sm" onClick={() => { setPlatform(p); router.push("/home"); }}>Add {PLATFORMS[p].label}</Button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Identity" note="You entered this. Public to every brand.">
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <Field id="name" label="Name"><Input id="name" required maxLength={100} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field id="category" label="Main category"><select id="category" required className={select} value={f.category} onChange={(e) => set({ category: e.target.value })}><option value="" disabled>Pick one</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field id="city" label="City you live in"><Input id="city" required autoComplete="address-level2" maxLength={60} value={f.city} onChange={(e) => set({ city: e.target.value })} /></Field>
          </div>
        </Panel>

        <Panel title="Contact" note="You entered this. Private until you and a brand agree a deal.">
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <div><Field id="email" label="Work email" hint={d.contacts.email && `Saved: ${d.contacts.email}. Type here only to change it.`}><Input id="email" type="email" required={!d.contacts.email} autoComplete="email" maxLength={320} value={f.email} onChange={(e) => set({ email: e.target.value })} /></Field>
            {!d.contacts.email && me?.email && me.email !== f.email && <button type="button" className="mt-2 text-small text-primary underline" onClick={() => set({ email: me.email! })}>Use my sign-in email</button>}</div>
            <Field id="phone" label="Phone, if you like" hint={d.contacts.phone && `Saved: ${d.contacts.phone}. Type here only to change it.`}><Input id="phone" type="tel" autoComplete="tel" maxLength={30} value={f.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
          </div>
        </Panel>

        <details className="rounded-2xl border bg-card" open={!fresh}>
          <summary className="cursor-pointer px-5 py-4 font-semibold">Prices and payment preferences <span className="font-normal text-body">· Optional</span></summary>
        <Panel title="Services and rates" note="You entered this. Brands see it after unlocking you. Leave a format blank if you don't offer it; brands then see our estimate, marked Est.">
          <div className="space-y-5 px-5 pb-5">
            {list.map((x) => (
              <fieldset key={x.platform} className="grid gap-5 sm:grid-cols-3">
                {list.length > 1 && <legend className="mb-2 text-sm font-medium sm:col-span-3">{PLATFORMS[x.platform].label}</legend>}
                {RATES[x.platform].map(([k, label]) => {
                  const t = x.typicalRates[k];
                  return <Field key={k} id={`r-${k}`} label={`${label}, in rupees`} hint={t && `Usual for your size: ${inr(t.min)} to ${inr(t.max)}`}><Input id={`r-${k}`} inputMode="numeric" autoComplete="off" maxLength={14} value={typed[x.platform].rates[k]} onChange={(e) => edit(x.platform, { rates: { ...typed[x.platform].rates, [k]: e.target.value } })} /></Field>;
                })}
              </fieldset>
            ))}
            <Picks legend="You work for" options={PAY} value={f.paymentTypes} onChange={(paymentTypes) => set({ paymentTypes })} />
          </div>
        </Panel>

        </details>
        <details className="rounded-2xl border bg-card">
          <summary className="cursor-pointer px-5 py-4 font-semibold">Languages, bio and other details <span className="font-normal text-body">· Optional</span></summary>
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <Field id="state" label="State"><Input id="state" autoComplete="address-level1" maxLength={60} value={f.stateName} onChange={(e) => set({ stateName: e.target.value })} /></Field>
            <Field id="gender" label="Gender"><select id="gender" className={select} value={f.gender} onChange={(e) => set({ gender: e.target.value })}><option value="">Rather not say</option>{["Female", "Male", "Non-binary"].map((g) => <option key={g}>{g}</option>)}</select></Field>
            <div className="sm:col-span-2"><Picks legend="Languages you post in" options={[...new Set([...LANGUAGES, ...f.languages])].map((l) => [l, l])} value={f.languages} onChange={(languages) => set({ languages })} /></div>
            <Field id="about" label="What you post" className="sm:col-span-2" hint="Two sentences are enough. No links or contacts here."><Textarea id="about" rows={3} maxLength={600} value={f.about} onChange={(e) => set({ about: e.target.value })} /></Field>
          </div>
        {list.map((x) => <TypedAudience key={x.platform} d={x} t={typed[x.platform]} onChange={(patch) => edit(x.platform, patch)} />)}

        </details>
        <label className="flex cursor-pointer items-start gap-3 py-1 text-body">
          <input type="checkbox" required checked={f.agreed} onChange={(e) => set({ agreed: e.target.checked })} className="focus-ring mt-1 size-5 shrink-0 cursor-pointer rounded accent-primary" />
          <span>I own or manage these channels. Creolytics may list my name, bio, photo and public stats. Brands can unlock my insights, rates and work contact.</span>
        </label>
        <div className={cn(dirty && "sticky bottom-20 z-10 shadow-[var(--shadow-float)] lg:bottom-4", "flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white/95 px-4 py-3 backdrop-blur")}>
          <p role="status" className="text-small text-body">{save.busy ? "Saving…" : dirty ? <span className="font-medium text-warning">Unsaved changes</span> : fresh ? "Not published yet" : "All changes saved"}</p>
          <Button type="submit" loading={save.busy} disabled={!dirty && !fresh}>{fresh ? "Publish my profile" : "Save changes"}</Button>
        </div>
      </form>
      <div className="mt-9 space-y-5">
        <h2 className="display text-xl">Imported from your channels</h2>
        {list.map(x => <Fetched key={x.platform} d={x} />)}
      </div>
    </>
  );
}

/** What the platform gave us with their permission: shown, never typed. */
function Fetched({ d }: { d: Data }) {
  const label = PLATFORMS[d.platform].label;
  const o = d.overview;
  const a = d.audience;
  const fromPlatform = d.audienceSource === d.platform;
  const sync = useAction(() => api(`/creator/insights/refresh?platform=${d.platform}`, { method: "POST" }), () => "Refreshing insights");
  const views = d.recentPosts.flatMap(p => p.views == null ? [] : [{ label: p.label, value: p.views }]);
  const rows: [string, number][] = fromPlatform ? [
    ...([["Women", a.women], ["Men", a.men], ["Unspecified", a.unspecified], ["User specified", a.specified]] as [string, number | undefined][]).filter((r): r is [string, number] => r[1] != null),
    ...AGES.flatMap((k) => (a.ages?.[k] == null ? [] : [[k, a.ages[k]] as [string, number]])),
    ...(a.countries ?? []).map((x) => [country(x.code), x.pct] as [string, number]),
    ...(d.platform === "instagram" ? (a.cities ?? []).map((x) => [x.name, x.pct] as [string, number]) : []),
  ] : [];
  const stats = [
    [PLATFORMS[d.platform].followers, d.followers], ["Posts", d.posts], ["Typical views", d.medianViews],
    ["Engagement", d.engagementRate == null ? null : `${d.engagementRate}%`], ["30-day growth", d.growth == null ? null : `${d.growth}%`],
    ["Following", d.facts.follows], ["Total views", d.facts.totalViews], ["Started", d.facts.since],
  ] as const;
  return (
    <Panel title={`${label} · @${d.handle}`} note={`Imported, not editable${d.statsAt ? ` · public stats read ${day(d.statsAt)}` : ""}`}
      actions={d.connected ? <Button type="button" variant="outline" size="sm" loading={pending(d) || sync.busy} onClick={() => sync.run([])}><RefreshCw /> Refresh insights</Button> : <Button variant="outline" size="sm" asChild><Link href="/settings" onClick={() => setPlatform(d.platform)}>Connect for insights</Link></Button>}>
      <div className="space-y-5 px-5 pb-5">
        {d.bio && <p className="whitespace-pre-line text-small text-body [overflow-wrap:anywhere]">{d.bio}</p>}
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">{stats.map(([k,v]) => v == null ? null : <div key={k}><dt className="text-small text-body capitalize">{k}</dt><dd className="mt-1 font-mono text-lg">{typeof v === "number" ? full(v) : v}</dd></div>)}</dl>
        {!!views.length && <div><h3 className="mb-3 font-medium">Recent video views</h3><Columns rows={views} name="Views" format={num} line={d.medianViews ?? undefined} /></div>}
        {o && <ChannelDashboard data={o} label={label} />}
        {pending(d) && <p role="status" className="text-small text-primary">Importing dashboard data… You can keep editing.</p>}
        {!!rows.length && <h3 className="font-semibold">{d.platform === "youtube" ? "Viewers · 90 days" : "Follower demographics"}</h3>}
        {!!rows.length && <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr_3.25rem] items-center gap-3 text-small"><dt className="truncate" title={k}>{k}</dt><dd aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${v}%` }} /></dd><dd className="text-right font-mono">{v}%</dd></div>)}</dl>}
        {!rows.length && !pending(d) && <p className="text-small text-body">{d.connected ? `${label} hasn’t returned audience demographics. Some reports require more viewers or additional permissions.` : "Connect your channel in Settings to import private analytics."}</p>}
      </div>
    </Panel>
  );
}

/** The audience numbers only the creator can give: all of them without a connection, only cities on YouTube, none on a connected Instagram. */
function TypedAudience({ d, t, onChange }: { d: Data; t: Typed; onChange: (patch: Partial<Typed>) => void }) {
  const connected = d.connected || d.audienceChecked || d.audienceSource === d.platform;
  if (d.platform === "instagram" && connected) return null; // Instagram gives cities too.
  const id = (x: string) => `${d.platform}-${x}`;
  return (
    <Panel title={`Your ${PLATFORMS[d.platform].label} audience`} note={connected ? "YouTube doesn't give cities, so add your top ones here." : AUDIENCE_HINT[d.platform]}>
      <div className="space-y-5 px-5 pb-5">
        {!connected && <><div className="grid max-w-md grid-cols-2 gap-4">
          <Field id={id("women")} label="Women, %"><Input id={id("women")} inputMode="decimal" autoComplete="off" maxLength={6} value={t.women} onChange={(e) => onChange({ women: e.target.value })} /></Field>
          <Field id={id("men")} label="Men, %"><Input id={id("men")} inputMode="decimal" autoComplete="off" maxLength={6} value={t.men} onChange={(e) => onChange({ men: e.target.value })} /></Field>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Ages, %</legend>
          <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-7">
            {AGES.map((k) => <div key={k}><label htmlFor={id(k)} className="text-small text-body">{k}</label><Input id={id(k)} inputMode="decimal" autoComplete="off" maxLength={6} value={t.ages[k]} onChange={(e) => onChange({ ages: { ...t.ages, [k]: e.target.value } })} /></div>)}
          </div>
        </fieldset></>}
        <fieldset className="max-w-md space-y-2">
          <legend className="mb-2 text-sm font-medium">Top cities</legend>
          {t.cities.map((c, i) => {
            const change = (patch: Partial<typeof c>) => onChange({ cities: t.cities.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
            return <div key={i} className="grid grid-cols-[1fr_6rem] gap-3"><Input aria-label={`City ${i + 1}`} placeholder="City" autoComplete="off" maxLength={60} value={c.name} onChange={(e) => change({ name: e.target.value })} /><Input aria-label={`City ${i + 1}, percent`} placeholder="%" inputMode="decimal" autoComplete="off" maxLength={6} value={c.pct} onChange={(e) => change({ pct: e.target.value })} /></div>;
          })}
          {t.cities.length < 5 && <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ cities: [...t.cities, { name: "", pct: "" }] })}><Plus /> Add a city</Button>}
        </fieldset>
      </div>
    </Panel>
  );
}
