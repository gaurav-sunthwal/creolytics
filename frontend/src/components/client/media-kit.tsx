"use client";

import { useState } from "react";
import { BadgeCheck, CalendarDays, ExternalLink, LockKeyhole, MapPin, Minus, Plus } from "lucide-react";
import { ProfilePicture, SavePdf } from "@/components/marketing/profile-parts";
import { day, full, inr, num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { services, subtotal, type Field, type Group, type Kit, type Row } from "@/lib/media-kit";
import { caption, Charts, columns, Ranking, Switch, Trend } from "./kit-charts";

type Identity = { platform?: string; summary?: string; name: string; avatar?: string | null; handle: string; category: string; city: string; languages: string[]; statsAt?: number | null; followers: number; engagementRate: number | null; medianViews?: number | null };
const heading = "font-heading text-[22px] font-semibold leading-tight";
const divider = "border-t pt-6";
const label = (v: string | number) => typeof v === "number" ? full(v) : v;

function Value({ field, v, demo }: { field: Field; v: string | number; demo: boolean }) {
  switch (field.kind) {
    case "date": return day(String(v));
    case "percent": return `${v}%`;
    case "money": return inr(+v);
    case "url": return demo ? <span className="text-body">Sample link</span> :
      <a target="_blank" rel="noopener noreferrer nofollow" className="focus-ring inline-flex items-center gap-1 text-primary underline underline-offset-4" href={String(v)}>
        {new URL(String(v)).hostname}<ExternalLink size={14} />
      </a>;
    default: return label(v);
  }
}

function Facts({ group, row, demo, skip = [] }: { group: Group; row: Row; demo: boolean; skip?: string[] }) {
  const entries = group.fields.filter(f => row[f.key] != null && !skip.includes(f.key));
  if (!entries.length) return null;
  return <dl className="grid gap-x-8 gap-y-4 @lg:grid-cols-2 @3xl:grid-cols-3">
    {entries.map(f => <div key={f.key} className={cn("min-w-0", f.kind === "long" && "col-span-full")}>
      <dt className={caption}>{f.label}</dt><dd className="mt-1 whitespace-pre-line text-[15px] font-medium"><Value field={f} v={row[f.key]} demo={demo} /></dd>
    </div>)}
  </dl>;
}

function Breakdown({ rows }: { rows: Row[] }) {
  const groups = new Map<string, [string, number][]>();
  for (const r of rows) {
    const key = `${r.platform} ${r.dimension} / ${day(String(r.asOf))}`;
    groups.set(key, [...(groups.get(key) ?? []), [String(r.name), +r.share]]);
  }
  return <div className={columns}>{[...groups].map(([k, items]) => <Ranking key={k} title={k} percent items={items.sort((a,b) => b[1]-a[1])} />)}</div>;
}

function EntryList({ group, rows, demo }: { group: Group; rows: Row[]; demo: boolean }) {
  if (group.key === "mix") return <Breakdown rows={rows} />;
  const ordered = [...rows].sort((a, b) => String(b.until ?? b.date ?? "").localeCompare(String(a.until ?? a.date ?? "")));
  const stories = group.key === "stories";
  const hide = ["platform", "format", "population", "from", "until", "date", "title", "brand", "frame"];
  if (group.key === "audience") hide.push("women", "men", "other", "teen", "young", "adult", "mid", "mature", "older", "senior");
  return <section className="min-w-0">
    <h3 className={heading}>{group.title}</h3>
    {stories && <div className={cn(columns, "my-6")}>{["reach","clicks"].map(k => <Ranking key={k} title={k === "reach" ? "Reach by frame" : "Link taps by frame"}
      items={rows.filter(r => typeof r[k] === "number").map(r => [`${r.title} / ${day(String(r.date))} / ${r.frame}`, +r[k]])} />)}</div>}
    <div className="mt-4 divide-y rounded-2xl border">
      {ordered.map((row, i) => {
        const title = [row.title || row.brand, row.frame && `Frame ${row.frame}`, row.platform, row.format || row.population, row.from && day(String(row.from)), (row.until || row.date) && day(String(row.until || row.date))].filter(Boolean).join(" / ");
        const n = row.views ?? row.median ?? row.reach;
        const content = <div className="space-y-6 p-5 [&>div:empty]:hidden">
          <Charts group={group} row={row} />
          <Facts group={group} row={row} demo={demo} skip={hide} />
        </div>;
        return title ? <details key={i} open={i === 0} className="group/entry print:break-inside-avoid">
          <summary className="focus-ring cursor-pointer rounded-xl p-5 font-medium text-primary hover:bg-subtle">
            {title}{n != null && <span className="ml-3 inline-block font-mono text-sm text-body">{num(+n)} {row.views != null ? "views" : row.median != null ? "median views" : "reach"}</span>}
          </summary>
          {content}
        </details> : <div key={i}>{content}</div>;
      })}
    </div>
  </section>;
}

function Planner({ kit }: { kit: Kit }) {
  const items = services(kit);
  const [counts, set] = useState<Record<number, number>>({});
  const total = subtotal(items, counts);
  if (!items.length) return null;
  const max = Math.max(...items.map(x => x.price));
  return <section>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h3 className={heading}>Build a brief</h3><p className={caption}>Choose quantities to estimate fees before taxes, travel and discounts.</p></div>
      {total > 0 && <button className="focus-ring min-h-11 text-sm text-primary underline print:hidden" onClick={() => set({})}>Clear quantities</button>}
    </div>
    <ul className="divide-y">{items.map(({ name, price, note }, i) => {
      const n = counts[i] ?? 0;
      return <li key={i} className="grid break-inside-avoid grid-cols-[1fr_auto] items-center gap-3 py-3 @xl:grid-cols-[1fr_7rem_auto]">
        <div className="min-w-0"><p className="font-medium">{name}</p>{note && <p className={caption}>{note}</p>}
          <div className="mt-2 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-moss" style={{ width: `${price * 100 / max}%` }} /></div>
        </div>
        <span className="text-right font-mono text-sm">{inr(price)}</span>
        <div className="flex w-fit items-center rounded-full border">
          {[-1, 1].map(step => <button key={step} aria-label={`${step > 0 ? "Add" : "Remove"} ${name}`} disabled={step > 0 ? n >= 99 : !n}
            className={cn("focus-ring grid size-11 place-items-center rounded-full hover:bg-secondary disabled:opacity-30 print:hidden", step > 0 && "order-last")}
            onClick={() => set({ ...counts, [i]: n + step })}>{step > 0 ? <Plus size={16} /> : <Minus size={16} />}</button>)}
          <span className="w-6 text-center font-mono">{n}</span>
        </div>
      </li>;
    })}</ul>
    <div className="sticky bottom-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-deep px-5 py-4 text-white print:static">
      <span>Estimated subtotal</span><output className="font-mono text-xl">{inr(total)}</output>
    </div>
  </section>;
}

function Overview({ kit, rows, go, demo, chartFallback, paywall }: { paywall?: React.ReactNode; chartFallback?: React.ReactNode; kit: Kit; rows: Row[]; go: (s: string) => void; demo: boolean }) {
  const booking = kit.values.booking?.[0] ?? {};
  const intro = kit.values.intro?.[0] ?? {};
  const rates = services(kit);
  const chart = rows.some(r => ["views","followers","unique","interactions","hours"].some(k => r[k] != null));
  const latest = [...rows].sort((a, b) => String(b.until).localeCompare(String(a.until)))[0];
  const typical = [...(kit.values.formats ?? [])].filter(r => r.platform === latest?.platform && r.median != null)
    .sort((a, b) => String(b.until).localeCompare(String(a.until)))[0];
  const hasGraph = chart || !!chartFallback;
  const brief = rates.length > 0 || booking.lead != null || booking.next || booking.slots != null;
  return <div className="space-y-8">
    {(hasGraph || brief || paywall) && <div className={cn("grid gap-7", hasGraph && (brief || paywall) && "@3xl:grid-cols-[1.55fr_1fr]")}>
      {!chart && chartFallback}
      {chart && <div className="min-w-0">
        <Trend rows={rows} />
        {(latest.followers != null || typical) && <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 border-t pt-4 text-sm text-body">
          {latest.followers != null && <span><strong className="font-mono font-medium text-foreground">{num(+latest.followers)}</strong> {latest.platform === "YouTube" ? "subscribers" : "followers"} on {day(String(latest.until))}</span>}
          {typical && <span><strong className="font-mono font-medium text-foreground">{num(+typical.median)}</strong> median {typical.format} views{typical.sample && ` across ${typical.sample} posts`} through {day(String(typical.until))}</span>}
        </div>}
      </div>}
      {paywall || (brief && <section className="flex min-w-0 flex-col rounded-2xl bg-deep p-5 text-white sm:p-6">
        <h3 className="flex items-center gap-2 font-heading text-xl font-semibold"><CalendarDays size={20} />Booking details</h3>
        <dl className="mt-3 flex-1 divide-y divide-white/15 text-[15px]">
          {booking.next && <div className="flex flex-wrap justify-between gap-1 py-3"><dt>Next shoot</dt><dd>{day(String(booking.next))}</dd></div>}
          {booking.lead != null && <div className="flex justify-between gap-2 py-3"><dt>Lead time</dt><dd>{booking.lead} days</dd></div>}
          {booking.slots != null && <div className="flex justify-between gap-2 py-3"><dt>Open slots this month</dt><dd>{booking.slots}</dd></div>}
          {rates.slice(0, 2).map((r,i) => <div key={i} className="flex justify-between gap-2 py-3"><dt>{r.name}</dt><dd className="font-mono">{inr(r.price)}</dd></div>)}
        </dl>
        {!!rates.length && <button className="focus-ring mt-3 min-h-11 rounded-full bg-secondary font-medium text-deep hover:bg-white print:hidden" onClick={() => go("Pricing")}>Plan a budget</button>}
      </section>)}
    </div>}
    {kit.groups.filter(g => g.tab === "Overview").map(g => {
      const skip = g.key === "intro" ? ["pitch"] : ["status","lead","slots","next"];
      const row = g.key === "intro" ? intro : booking;
      return Object.keys(row).some(k => !skip.includes(k)) && <section key={g.key} className="border-t pt-6"><h3 className={cn(heading,"mb-5")}>{g.title}</h3><Facts group={g} row={row} demo={demo} skip={skip} /></section>;
    })}
  </div>;
}

export function MediaKit({ kit, person, demo = false, actions, children, sections = {}, chartFallback, unlock, offer }: {
  /** Beside `unlock`, when it does something other than unlock. */ offer?: { title: string; text: string };
  unlock?: React.ReactNode;
  sections?: Record<string, React.ReactNode>; chartFallback?: React.ReactNode;
  kit: Kit; person: Identity; demo?: boolean; actions?: React.ReactNode; children?: React.ReactNode;
}) {
  const [tab, select] = useState("Overview");
  const [filter, setFilter] = useState("Instagram");
  const { values, groups } = kit;
  const booking = values.booking?.[0] ?? {};
  const tabs = ["Overview", "Audience", "Performance", "Work", "Partnerships", "Pricing", "Terms", "Platform report"];
  const youtube = person.platform === "youtube";
  const active = tabs.includes(tab) ? tab : "Overview";
  const gated = (name: string) => !!unlock && !["Overview", "Performance", "Work"].includes(name);
  const paywall = unlock && <section className="flex min-w-0 flex-col justify-center rounded-2xl bg-deep p-5 text-white sm:p-6">
    <h3 className="flex items-center gap-2 text-xl">{!offer && <LockKeyhole className="size-5" />} {offer?.title ?? "Unlock full profile"}</h3>
    <p className="mt-3 max-w-prose text-sm leading-relaxed text-white/85">
      {offer?.text ?? "See available audience insights, past partnerships, detailed rates, terms and contact information. One unlock covers every section."}
    </p>
    <div className="mt-5 flex flex-wrap items-center gap-2 [&_p]:text-white/85">{unlock}</div>
    {demo && <p className="mt-3 text-xs text-white/80">This example uses a sample credit. Your account balance stays the same.</p>}
  </section>;
  const relevant = groups.filter(g => g.tab === active);
  const source = active === "Overview" ? (values.insights ?? []) : relevant.flatMap(g => values[g.key] ?? []);
  const channels = [...new Set([...(active === "Work" && values.stories?.length ? ["Instagram"] : []), ...source.filter(r => r.platform).map(r => String(r.platform))])];
  const channel = channels.includes(filter) ? filter : channels[0];
  const rows = (key: string) => (values[key] ?? []).filter(r => key === "stories" ? channel !== "YouTube" : !r.platform || r.platform === channel);
  const summary = values.intro?.[0]?.pitch || person.summary;
  const available = active === "Overview" || !!sections[active] || relevant.some(g => rows(g.key).length > 0)
    || (active === "Pricing" && services(kit).length > 0) || (active === "Platform report" && !!children);
  function go(t: string) {
    select(t);
    document.getElementById("kit-sections")?.scrollIntoView({ block: "nearest" });
  }
  return <article className="@container min-w-0 [overflow-wrap:anywhere] print:[print-color-adjust:exact]">
    <header className="flex flex-wrap items-start gap-5 sm:gap-6">
      <ProfilePicture src={person.avatar} name={person.name} />
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-heading text-[clamp(1.5rem,3vw,2rem)] leading-tight font-semibold tracking-tight">{person.name}</h1>
          {booking.status && <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-primary">{booking.status}</span>}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-body">
          <span>{person.handle}</span><span>{person.category}</span>{person.city && <span className="inline-flex items-center gap-1"><MapPin size={14} />{person.city}</span>}{person.languages.join(", ")}
        </p>
        {(person.statsAt || person.followers > 0 || person.engagementRate != null || person.medianViews != null) && <p className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[15px]">
          {person.followers > 0 && <span><strong>{num(person.followers)}</strong> {youtube ? "subscribers" : "followers"}</span>}
          {person.medianViews != null && <span><strong>{num(person.medianViews)}</strong> median {youtube ? "video" : "Reel"} views</span>}
          {person.engagementRate != null && <span><strong>{pct(person.engagementRate)}</strong> engagement</span>}
          {person.statsAt && <span className={caption}>{demo ? "Sample Instagram" : youtube ? "YouTube" : "Instagram"} / {day(person.statsAt)}</span>}
        </p>}
        {summary && <p className="mt-3 max-w-2xl text-[16px] leading-relaxed">{summary}</p>}
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-2 print:hidden">{actions}{!unlock && <SavePdf />}</div>
    </header>
    <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 text-[13px] text-body">
      {kit.verified && <span className="inline-flex items-center gap-1.5"><BadgeCheck className="shrink-0 text-primary" size={16} />{demo ? "Sample ownership check" : "Channel ownership checked"} {day(kit.verified)}</span>}
      {kit.updated && <span>{demo ? "Fictional figures" : "Kit supplied by creator"}, updated {day(kit.updated)}</span>}
    </div>
    <nav id="kit-sections" aria-label="Creator details" className="mt-5 flex scroll-mt-24 flex-wrap items-center gap-x-4 border-y py-2 @4xl:py-0 print:hidden">
      <select aria-label="Report section" className="focus-ring h-11 w-full rounded-lg border bg-card px-3 text-sm font-medium @4xl:hidden" value={active} onChange={e => go(e.target.value)}>
        {tabs.map(t => <option key={t} value={t}>{t}{gated(t) ? " (locked)" : ""}</option>)}
      </select>
      {tabs.map(t => <button key={t} aria-pressed={t === active} onClick={() => go(t)}
        className={cn("focus-ring hidden min-h-12 items-center gap-1.5 border-b-[3px] border-transparent text-sm @4xl:inline-flex font-medium text-body hover:text-primary", t === active && "border-primary text-primary")}>{t}{gated(t) && <LockKeyhole aria-label="Locked" size={13} />}</button>)}
    </nav>
    {!unlock && <div className="hidden print:block">
      <h2 className="my-4 text-xl">Media kit</h2>
      {Object.keys(kit.rates).length > 0 && <p>{Object.entries(kit.rates).map(([k,v]) => `${k} ${inr(v)}`).join(", ")}</p>}
      {groups.map(g => <section key={g.key} className="mt-6 border-t pt-4">
        <h3 className="text-lg">{g.title}</h3>
        {values[g.key]?.map((row, i) => <div className="break-inside-avoid py-3" key={i}><Facts group={g} row={row} demo={demo} /></div>)}
      </section>)}
    </div>}
    {active !== "Platform report" && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <h2 className="font-heading text-2xl font-semibold">{active === "Overview" ? "At a glance" : active}</h2>
      {channels.length > 1 && <Switch label="Channel" options={channels} active={channel} onChange={setFilter} />}
    </div>}
    <div className={cn("mt-6 space-y-8", active !== "Platform report" && active !== "Pricing" && "print:hidden")}>
      {gated(active) ? paywall : <>
      {active === "Overview" && <Overview kit={kit} rows={rows("insights")} go={go} demo={demo} chartFallback={chartFallback} paywall={paywall} />}
      {active === "Performance" && <Trend rows={rows("insights")} />}
      {!unlock && <div hidden={active !== "Pricing"}><Planner kit={kit} /></div>}
      {active !== "Overview" && relevant.filter(g => !["prices","packages"].includes(g.key) && rows(g.key).length).map(g =>
        <div className={cn(divider,"print:hidden")} key={g.key}><EntryList group={g} rows={rows(g.key)} demo={demo} /></div>)}
      {sections[active]}
      {active === "Platform report" && children}
      {!available && <p className="rounded-xl border bg-subtle p-5 text-body">{active} data is not available for this creator yet.</p>}
      </>}
    </div>
  </article>;
}
