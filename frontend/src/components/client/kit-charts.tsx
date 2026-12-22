"use client";

import { useId, useState } from "react";
import { day, full, num } from "@/lib/format";
import { cn } from "@/lib/utils";

import type { Group, Row } from "@/lib/media-kit";

type Point = [string, number];
const month = (v: string | number) => day(String(v)).split(" ").slice(0, 2).join(" ");
export const caption = "text-[13px] leading-5 text-body";

export function Switch({ options, active, onChange, label }: { options: string[]; active: string; onChange: (s: string) => void; label: string }) {
  return <div role="group" aria-label={label} className="flex w-fit flex-wrap gap-1 rounded-2xl bg-muted p-1 print:hidden">
    {options.map(x => <button key={x} onClick={() => onChange(x)} aria-pressed={active === x}
      className={cn("focus-ring min-h-9 rounded-xl px-3 text-sm font-medium hover:text-primary pointer-coarse:min-h-11", x === active && "bg-card text-primary shadow-xs")}>{x}</button>)}
  </div>;
}

/** Observations are displayed in report order. Each point exposes the exact reporting window. */
export function Trend({ rows }: { rows: Row[] }) {
  const id = useId();
  const series = { Views: "views", Audience: "followers", "Unique viewers": "unique", Interactions: "interactions", "Watch hours": "hours" };
  const metrics = Object.entries(series).filter(([, key]) => rows.some(row => typeof row[key] === "number"));
  const [chosen, choose] = useState("");
  const [hover, inspect] = useState<number | null>(null);
  if (!metrics.length) return null;
  const [name, key] = metrics.find(([n]) => n === chosen) ?? metrics[0];
  const points = rows.filter(r => typeof r[key] === "number").sort((a, b) => String(a.until).localeCompare(String(b.until)));
  const max = Math.max(1, ...points.map(r => +r[key]));
  const index = hover !== null && points[hover] ? hover : points.length - 1;
  const current = points[index];
  const x = (i: number) => points.length === 1 ? 300 : 10 + (580 * i) / (points.length - 1);
  const y = (r: Row) => 176 - (+r[key] * 160) / max;
  const line = points.map((r, i) => `${x(i)},${y(r)}`).join(" ");
  const metric = name === "Audience" ? current.platform === "YouTube" ? "Subscribers" : "Followers" : name;
  return <section className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg">{current.platform} trend</h3>
      <select aria-label="Chart metric" className="focus-ring min-h-11 rounded-xl border bg-card px-3 text-sm font-medium" value={name} onChange={e => { choose(e.target.value); inspect(null); }}>
        {metrics.map(([n]) => <option key={n}>{n}</option>)}
      </select>
    </div>
    <div className="mt-4 flex flex-wrap items-end justify-between gap-1">
      <p className="flex flex-wrap items-baseline gap-2"><strong className="font-heading text-3xl font-semibold tabular-nums">{full(+current[key])}</strong><span className="text-sm text-body">{metric.toLowerCase()}</span></p>
      <p className={caption}>{day(String(current.from))} – {day(String(current.until))}</p>
    </div>
    <div className="relative mt-4 h-44" onMouseLeave={() => inspect(null)}>
      <svg aria-hidden className="size-full overflow-visible" viewBox="0 0 600 180" preserveAspectRatio="none">
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--sage)" stopOpacity=".44" /><stop offset="1" stopColor="var(--sage)" stopOpacity=".04" /></linearGradient></defs>
        {[16, 56, 96, 136, 176].map(h => <path key={h} d={`M0 ${h}H600`} stroke="var(--border)" strokeDasharray={h === 176 ? "" : "4 4"} />)}
        <polygon points={`10,176 ${line} 590,176`} fill={points.length > 1 ? `url(#${id})` : "none"} />
        <polyline points={line} stroke="var(--primary)" strokeWidth="3" strokeLinejoin="round" fill="none" vectorEffect="non-scaling-stroke" />
        <path d={`M${x(index)} ${y(current)}V176`} stroke="var(--primary)" strokeDasharray="4 4" />
      </svg>
      {points.map((r, i) => <button key={r.until} aria-label={`${day(String(r.from))} to ${day(String(r.until))}, ${full(+r[key])} ${metric}`}
        className="focus-ring absolute top-0 h-full -translate-x-1/2 rounded-lg" onMouseEnter={() => inspect(i)} onClick={() => inspect(i)} onFocus={() => inspect(i)} onBlur={() => inspect(null)}
        style={{ left: `${x(i) / 6}%`, width: `min(44px, ${95 / points.length}%)` }}>
        <span className={cn("absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card", i === index && "size-3.5 bg-primary ring-4 ring-primary/15")} style={{ top: `${y(r) / 1.8}%` }} />
      </button>)}
    </div>
    <div className={cn(caption, "mt-3 flex justify-between")}>{points.filter((_, i) => points.length <= 6 || i === 0 || i === points.length - 1 || (i % 3 === 0 && i < points.length - 2)).map(p => <span key={p.until}>{points.length === 6 ? month(p.until).split(" ")[1] : month(p.until)}</span>)}</div>
  </section>;
}

export function Ranking({ title, items, percent = false }: { title: string; items: Point[]; percent?: boolean }) {
  if (!items.length) return null;
  const max = percent ? 100 : Math.max(1, ...items.map(x => x[1]));
  return <section className="min-w-0 break-inside-avoid">
    <h3 className="mb-4 text-base">{title}</h3>
    <ul className="space-y-3">{items.map(([label, value], i) => <li key={i}>
      <div className="mb-1 flex justify-between gap-3 text-sm"><span>{label}</span><span className="font-mono tabular-nums">{percent ? `${value}%` : full(value)}</span></div>
      <div className="h-2 rounded-full bg-muted"><div style={{ width: `${value * 100 / max}%` }} className="h-full rounded-full bg-primary hover:bg-moss" /></div>
    </li>)}</ul>
  </section>;
}

function Ring({ items }: { items: Point[] }) {
  const colors = ["var(--primary)", "var(--sage)", "var(--sand)"];
  return <section>
    <h3 className="mb-4 text-base">Gender</h3>
    <div className="flex flex-wrap items-center gap-5">
      <svg viewBox="0 0 120 120" className="size-32 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="16" stroke="var(--muted)" />
        {items.map(([, v], i) => <circle key={i} cx="60" cy="60" r="50" fill="none" pathLength={100} strokeWidth="16" stroke={colors[i]}
          strokeDasharray={`${v} ${100 - v}`} strokeDashoffset={-items.slice(0, i).reduce((s, p) => s + p[1], 0)} />)}
      </svg>
      <ul className="min-w-36 flex-1 space-y-3">{items.map(([label, v], i) => <li key={label} className="flex items-center gap-2 text-sm">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: colors[i] }} />{label}<span className="ml-auto font-mono">{v}%</span>
      </li>)}</ul>
    </div>
  </section>;
}

export const columns = "grid min-w-0 gap-x-10 gap-y-7 @2xl:grid-cols-2";
export function Charts({ group, row }: { group: Group; row: Row }) {
  const get = (...keys: string[]): Point[] => group.fields.flatMap(f => keys.includes(f.key) && typeof row[f.key] === "number" ? [[f.label, +row[f.key]]] : []);
  const gender = get("women", "men", "other");
  if (group.key === "audience") return <div className={columns}>
    <Ranking title="Age distribution" items={get("teen", "young", "adult", "mid", "mature", "older", "senior")} percent />
    {!!gender.length && <Ring items={gender} />}
  </div>;
  const views = get("day", "week", "month");
  return <div className={columns}>
    <Ranking title="Viewing behaviour" items={get("retention", "completion", "nonFollowers", "ctr", "tapRate", "onTime")} percent />
    <Ranking title="Interactions" items={get("likes", "comments", "saves", "shares", "replies", "clicks", "stickers")} />
    <Ranking title="Views by placement" items={get("organic", "paid").filter(() => group.key === "formats")} />
    <Ranking title="Campaign actions" items={get("visits", "leads", "signups", "orders", "customers")} />
    {!!views.length && <section><h3>Views over time</h3><div className="mt-4 flex h-36 items-end gap-3">
      {views.map(([label, n]) => <div key={label} className="flex h-full flex-1 flex-col justify-end text-center text-xs"><span>{num(n)}</span>
        <span className="my-2 block rounded-t-md bg-primary hover:bg-moss" style={{ height: `${n * 65 / Math.max(1, ...views.map(p => p[1]))}%` }} />{label.replace("Views after ", "")}</div>)}
    </div></section>}
  </div>;
}
