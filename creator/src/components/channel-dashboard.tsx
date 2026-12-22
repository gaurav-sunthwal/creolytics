"use client";

import { Trend } from "@/components/charts";
import { day, full, num } from "@/lib/format";
import { OVERVIEW_LABELS, SIGNALS, type Overview } from "@/lib/share";

const titles = { devices: "Viewing devices", traffic: "Traffic sources", formats: "Content formats" };
const readable = (s: string) => s.toLowerCase().replaceAll("_", " ").replace(/^./, c => c.toUpperCase());

/** The platform totals and our derived ratios are kept visibly separate. */
export function ChannelDashboard({ data: o, label }: { data: Overview; label: string }) {
  const daily = o.daily ?? [];
  const metric = o.dailyMetric === "reach" ? "Daily reach" : "Daily views";
  const signals = SIGNALS.filter(([key]) => o[key] != null);
  return <div className="@container min-w-0 space-y-5">
    <div className="flex flex-wrap items-baseline justify-between gap-1">
      <h3 className="font-semibold">{label} · Last {o.days} days</h3>
      <span className="text-xs text-muted-foreground">Imported {day(o.at)}</span>
    </div>
    <dl className="grid grid-cols-2 gap-2 @lg:grid-cols-3 @3xl:grid-cols-4">
      {OVERVIEW_LABELS.filter(([k]) => o[k] != null).map(([key, name]) => <div key={key} className="rounded-xl bg-muted px-3.5 py-3">
        <dt className="text-small text-body">{name}</dt><dd className="mt-1 font-mono text-lg font-medium">{full(o[key]!)}</dd>
      </div>)}
    </dl>
    {daily.length > 1 && <div className="rounded-xl border pt-4">
      <h4 className="px-5 font-medium">{metric}</h4>
      <p className="mb-4 px-5 text-xs text-body">{day(daily[0].day)} – {day(daily[daily.length - 1].day)} · Reported days only</p>
      <Trend name={metric} rows={daily.map(r => ({ label: day(r.day).split(" ").slice(0,2).join(" "), value: r.value }))} format={num} height={172} />
    </div>}
    {!!signals.length && <section className="rounded-xl bg-secondary p-4">
      <h4 className="font-semibold text-primary">Growth and audience response</h4>
      <dl className="mt-3 grid grid-cols-2 gap-4 @xl:grid-cols-3">
        {signals.map(([k, name]) => <div key={k}>
          <dt className="text-small text-body">{k === "weeklyChange" ? (o.dailyMetric === "reach" ? "Avg. daily reach change" : "Weekly views change") : name}</dt>
          <dd className="mt-1 font-mono text-xl font-medium">{["weeklyChange", "netSubscribers"].includes(k) && o[k]! > 0 && "+"}{full(o[k]!)}{["weeklyChange", "engagedPercent"].includes(k) && "%"}</dd>
        </div>)}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-body">
        {o.weeklyChange != null && "Change compares the last seven reported days with the seven days before them. "}
        {o.sharesPerThousand != null && "Shares show how often viewers passed content along. "}
        {o.savesPerThousand != null && "Saves show interest in returning to a post. "}
        {o.netSubscribers != null && "Net subscribers are gains minus losses. "}
        These figures describe past activity. Sales require campaign tracking.
      </p>
    </section>}
    {!!o.media?.length && <section>
      <h4 className="font-medium">Recent Instagram posts</h4>
      <p className="mt-1 text-xs text-body">Lifetime results by post. A dash means Instagram did not supply the number.</p>
      <div className="mt-3 overflow-x-auto rounded-xl border"><table className="w-full text-right text-small whitespace-nowrap">
        <thead className="bg-muted"><tr>{["Post", "Reach", "Views", "Saves", "Shares", "Interactions"].map(h => <th key={h} className="px-3 py-2 font-medium first:text-left">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{o.media.map((row, i) => <tr key={i}>
          <th className="px-3 py-3 text-left font-normal">{row.url ? <a className="text-primary underline" href={row.url} target="_blank" rel="noreferrer">{day(row.at)}</a> : day(row.at)} · {readable(row.format)}</th>
          {[row.reach, row.views, row.saves, row.shares, row.interactions].map((v,j) => <td key={j} className="px-3 font-mono">{v == null ? "—" : full(v)}</td>)}
        </tr>)}</tbody>
      </table></div>
    </section>}
    <div className="grid items-start gap-5 @2xl:grid-cols-2">
      {(Object.keys(titles) as (keyof typeof titles)[]).map(key => {
        const rows = o[key];
        if (!rows?.length) return null;
        const max = Math.max(1, ...rows.map(r => r.value));
        return <section key={key}>
          <h4 className="font-medium">{titles[key]} · Views</h4>
          <dl className="mt-3 space-y-3">{rows.map(r => <div key={r.name} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-small">
            <dt className="text-body">{readable(r.name)}</dt><dd className="font-mono">{full(r.value)}</dd>
            <dd aria-hidden className="col-span-2 h-1.5 rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${100*r.value/max}%` }} /></dd>
          </div>)}</dl>
        </section>;
      })}
    </div>
  </div>;
}

