"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Chip } from "@/components/badges";
import { Empty, Loaded, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { inr, num } from "@/lib/format";

type Range = { low: number; mid: number; high: number };
type Forecast = { range: Range | null; missing: number };
type Clash = { kind: string; brand: string; until: string | null; posts: string[] };
type Row = {
  creator: { id: string; name: string; handle: string; category: string; city: string; followers: number };
  fee: number | null; forecast: Range | null; fit: { score: number; reasons: string[] }; clashes: Clash[]; price: string | null;
  repeat: { finished: number; onTime: number | null; returningBrands: number } | null;
};
type Plan = {
  campaign: { id: string; title: string; competitors: string[]; budgetMax: number | null; videos: number };
  lists: { id: string; name: string; creators: Row[]; totals: { creators: number; fee: number; feeMissing: number; forecast: Forecast; fit: number | null; clashes: number } }[];
  outreach: { sent: number; seen: number; replied: number; accepted: number; declined: number };
  regional: { language: string; tier: string; creators: number; fee: number; forecast: Forecast }[];
  fairPrice: { low: number; high: number; deals: number } | null;
};
type List = { id: string; name: string; campaignId: string | null; creatorIds: string[] };

const views = (f: Forecast) => (f.range ? `${num(f.range.low)} to ${num(f.range.high)}` : "—") + (f.missing ? ` (${f.missing} without enough posts)` : "");
const fitTone = (n: number) => (n >= 75 ? "good" : n >= 50 ? "accent" : n > 0 ? "warn" : "bad");

/** Lists inside a campaign, with fees, typical views, brand fit and clashes; offers sent so far; and a split by language and city tier. */
export function CampaignPlanner({ campaignId }: { campaignId: string }) {
  const query = useQuery({ queryKey: ["campaign-plan", campaignId], queryFn: () => api<Plan>(`/campaigns/${campaignId}/plan`) });
  const lists = useQuery({ queryKey: ["lists"], queryFn: () => api<List[]>("/lists") });
  const attach = useAction((listId: string, id: string | null) => api<void>(`/lists/${listId}/campaign`, { method: "PUT", json: { campaignId: id } }), (_, __, id) => (id ? "List added to the campaign" : "List taken out"));
  const free = (lists.data ?? []).filter((l) => l.campaignId !== campaignId);
  return (
    <Panel title="Plan" note="Lists in this campaign, what they cost and what they typically get">
      <Loaded query={query}>
        {(p) => (
          <div className="space-y-6 px-5 pb-5">
            <div className="flex flex-wrap items-end gap-3">
              <label className="grid gap-1 text-small">Add a shortlist
                <select className="focus-ring h-10 min-w-56 rounded-lg border bg-card px-2 text-sm" value="" onChange={(e) => e.target.value && attach.run([e.target.value, campaignId])} disabled={attach.busy}>
                  <option value="">Pick a list…</option>
                  {free.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.creatorIds.length})</option>)}
                </select>
              </label>
              <Competitors key={p.campaign.competitors.join()} campaignId={campaignId} current={p.campaign.competitors} />
            </div>
            {!p.lists.length ? <Empty title="No lists in this campaign yet">Add a shortlist to see its fees, typical views and how well each creator fits.</Empty> : p.lists.map((l) => (
              <section key={l.id} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg">{l.name}</h3>
                  <Button size="sm" variant="ghost" onClick={() => attach.run([l.id, null])}>Take out</Button>
                </div>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {([["Creators", num(l.totals.creators)], ["Listed fees", `${inr(l.totals.fee)}${l.totals.feeMissing ? ` + ${l.totals.feeMissing} not shown` : ""}`],
                    ["Typical views", views(l.totals.forecast)], ["Average fit", l.totals.fit == null ? "—" : `${l.totals.fit}/100`], ["Clashes", num(l.totals.clashes)]] as const).map(([k, v]) => (
                    <div key={k} className="rounded-xl border p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 font-mono">{v}</dd></div>
                  ))}
                </dl>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[46rem] text-sm">
                    <thead><tr className="border-b text-left text-muted-foreground">{["Creator", "Fit", "Listed fee", "Typical views", "Price", "Track record"].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
                    <tbody>{l.creators.map((r) => (
                      <tr key={r.creator.id} className="border-b align-top">
                        <td className="p-2"><span className="block font-medium">{r.creator.name}</span><span className="text-xs text-muted-foreground">{r.creator.handle} · {r.creator.category} · {r.creator.city}</span>
                          {r.clashes.map((x, i) => <span key={i} className="mt-1 block text-xs text-destructive">Clash: {x.kind}, {x.brand}{x.until ? ` until ${x.until}` : ""}{x.posts.map((u, j) => <a key={u} href={u} target="_blank" rel="noreferrer" className="ml-1 underline">post {j + 1}</a>)}</span>)}
                        </td>
                        <td className="p-2"><Chip tone={fitTone(r.fit.score)}>{r.fit.score}</Chip><ul className="mt-1 space-y-0.5 text-xs text-body">{r.fit.reasons.map((x) => <li key={x}>{x}</li>)}</ul></td>
                        <td className="p-2 font-mono">{r.fee == null ? "—" : inr(r.fee)}</td>
                        <td className="p-2 font-mono">{r.forecast ? `${num(r.forecast.low)}–${num(r.forecast.high)}` : "—"}</td>
                        <td className="p-2 text-xs">{r.price ?? "—"}</td>
                        <td className="p-2 text-xs">{r.repeat ? `${r.repeat.finished} finished${r.repeat.onTime != null ? `, ${r.repeat.onTime}% on time` : ""}${r.repeat.returningBrands ? `, ${r.repeat.returningBrands} brands came back` : ""}` : "No finished deals yet"}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </section>
            ))}
            <p className="text-xs text-muted-foreground">
              Typical views run from the 25th to the 75th percentile of each creator&apos;s recent videos, times {p.campaign.videos} video {p.campaign.videos === 1 ? "post" : "posts"}. Stories aren&apos;t forecast.
              Fit: audience 30 (their city and languages), category 25, budget 15, score 15, no clash 15. {p.fairPrice ? `Usual price: ₹${p.fairPrice.low} to ₹${p.fairPrice.high} per 1,000 typical views, from ${p.fairPrice.deals} agreed deals.` : "A usual price shows once 10 deals are agreed on Creolytics."}
            </p>
            <div className="grid gap-5 lg:grid-cols-2">
              <section><h3 className="mb-2 text-lg">Offers sent</h3>
                <dl className="grid grid-cols-5 gap-2 text-center">{(["sent", "seen", "replied", "accepted", "declined"] as const).map((k) => <div key={k} className="rounded-xl border p-2"><dt className="text-xs capitalize text-muted-foreground">{k}</dt><dd className="font-mono text-lg">{p.outreach[k]}</dd></div>)}</dl>
              </section>
              <section><h3 className="mb-2 text-lg">By language and city tier</h3>
                {p.regional.length ? <table className="w-full text-sm"><tbody>{p.regional.map((g) => <tr key={g.language + g.tier} className="border-b"><td className="p-1.5">{g.language}</td><td className="p-1.5">{g.tier}</td><td className="p-1.5 font-mono">{g.creators}</td><td className="p-1.5 font-mono">{inr(g.fee)}</td><td className="p-1.5 font-mono text-xs">{views(g.forecast)}</td></tr>)}</tbody></table> : <p className="text-small text-body">Add a list to see the split.</p>}
              </section>
            </div>
          </div>
        )}
      </Loaded>
    </Panel>
  );
}

function Competitors({ campaignId, current }: { campaignId: string; current: string[] }) {
  const [text, setText] = useState(current.map((x) => `@${x}`).join(", "));
  const save = useAction(() => api<void>(`/campaigns/${campaignId}/competitors`, { method: "PUT", json: { competitors: text.split(/[,\s]+/).filter(Boolean) } }), () => "Competitors saved");
  return (
    <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); save.run([]); }}>
      <label className="grid gap-1 text-small">Competitors (posts for them in 90 days are a clash)
        <Input className="min-w-72" placeholder="@rivalbrand, @another" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <Button type="submit" variant="outline" loading={save.busy}>Save</Button>
    </form>
  );
}
