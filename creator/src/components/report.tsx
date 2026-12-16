"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, CircleHelp, TriangleAlert } from "lucide-react";
import { Trend } from "@/components/charts";
import { Gauge } from "@/components/gauge";
import { Empty, Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { day, inr, num, pct } from "@/lib/format";
import { AGES, type SharedAudience } from "@/lib/share";
import { cn } from "@/lib/utils";

/** The parts of the brands' ClientCreator (backend/app/schemas.py) this page shows. */
type Data = {
  handle: string; followers: number; engagementRate: number | null; medianViews: number | null; qualityScore: number | null; ratePerReel: number; priceConfirmed: boolean; statsAt: number | null;
  scoreParts: { key: string; points: number | null }[]; usual: { views: number; engagement: number } | null; shared: { at: number; audience: SharedAudience; source: string | null } | null;
  analysis: { checks?: { label: string; ok: boolean | null; text: string }[]; fairPrice?: { min: number; max: number } | null; history: { day: string; followers: number }[]; postsPerWeek: number | null } | null;
};
const PARTS: Record<string, [string, string]> = {
  engagement: ["Reactions", "Likes and comments, next to creators your size"], reach: ["Views", "Reel views, next to creators your size"], audience: ["Audience check", "Signs of bought followers, likes or views"],
  steady: ["Steady results", "Whether most reels do well, or only a few"], active: ["Active", "Three or more posts a week gets full points"],
};

export function Report() {
  const query = useQuery({ queryKey: ["report"], queryFn: () => api<Data>("/creator/report") });
  return (
    <>
      <PageHeader title="My report">What a brand sees about you. Worked out from your public posts, the same way for everyone.</PageHeader>
      <Loaded query={query}>{(c) => (c.statsAt ? <Content c={c} /> : <Panel><Empty title="No report yet">We haven&apos;t read your numbers from Instagram yet.</Empty></Panel>)}</Loaded>
    </>
  );
}

function Content({ c }: { c: Data }) {
  const a = c.analysis;
  const fair = a?.fairPrice;
  const asks = c.priceConfirmed ? c.ratePerReel : null;
  return (
    <div className="space-y-5">
      <Stats>
        <Stat label="Followers" value={num(c.followers)} note={`Read ${day(c.statsAt!)}`} />
        <Stat label="Views on a usual reel" value={num(c.medianViews)} note={c.usual ? `Usual for your size: ${num(c.usual.views)}` : undefined} />
        <Stat label="Engagement rate" value={pct(c.engagementRate)} note={c.usual ? `Usual for your size: ${pct(c.usual.engagement)}` : undefined} />
        <Stat label="Posts a week" value={a?.postsPerWeek ?? "N/A"} />
      </Stats>
      <div className="grid items-start gap-5 *:min-w-0 lg:grid-cols-2">
        <Panel title="Your score" note="65 is usual for an Indian creator your size.">
          <div className="space-y-5 px-5 pb-5">
            {c.qualityScore === null ? <p className="text-body">There aren&apos;t enough recent posts with public numbers to score you fairly yet.</p> : <div className="flex justify-center"><Gauge value={c.qualityScore} /></div>}
            <dl className="space-y-3">
              {c.scoreParts.filter((p) => PARTS[p.key]).map(({ key, points }) => (
                <div key={key} className="grid grid-cols-[1fr_auto] gap-x-3 text-small">
                  <dt><span className="font-medium">{PARTS[key][0]}</span><span className="block text-xs text-muted-foreground">{PARTS[key][1]}</span></dt><dd className="font-mono">{points ?? "N/A"}</dd>
                  <div aria-hidden className="col-span-2 mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${points ?? 0}%` }} /></div>
                </div>
              ))}
            </dl>
          </div>
        </Panel>
        <div className="space-y-5">
          {fair && (
            <Panel title="A fair price for one reel" note="Our estimate for your followers and the views you really get.">
              <div className="px-5 pb-5">
                <p className="font-mono text-2xl font-medium">{inr(fair.min)} to {inr(fair.max)}</p>
                <p className="mt-2 text-body">{asks === null ? "You haven't set a price, so brands see an estimate." : asks > fair.max ? `You ask ${inr(asks)}. Brands see that this is above what your views are usually worth.` : asks < fair.min ? `You ask ${inr(asks)}. You could ask for more.` : `You ask ${inr(asks)}, which is in this range.`}</p>
                <Button asChild variant="outline" size="sm" className="mt-4"><Link href="/profile">Change my price</Link></Button>
              </div>
            </Panel>
          )}
          <Audience c={c} />
        </div>
      </div>
      {!!a?.checks?.length && (
        <Panel title="Audience checks" note="Signs brands look at. They aren't proof of anything.">
          <ul className="grid gap-x-8 gap-y-4 px-5 pb-5 sm:grid-cols-2">
            {a.checks.map((x) => {
              const Icon = x.ok === null ? CircleHelp : x.ok ? Check : TriangleAlert;
              return <li key={x.label} className="flex gap-2.5 text-small"><Icon role="img" aria-label={x.ok === null ? "Not known yet" : x.ok ? "Good" : "Warning"} className={cn("mt-0.5 size-4 shrink-0", x.ok === null ? "text-muted-foreground" : x.ok ? "text-success" : "text-destructive")} /><span><span className="font-medium">{x.label}</span><span className="block text-body">{x.text}</span></span></li>;
            })}
          </ul>
        </Panel>
      )}
      {(a?.history.length ?? 0) >= 7 && <Panel title="Followers over time"><Trend name="Followers" format={num} rows={a!.history.map((h) => ({ label: day(h.day), value: h.followers }))} /></Panel>}
    </div>
  );
}

function Audience({ c }: { c: Data }) {
  if (!c.shared) return <Panel title="Your audience" note="Not filled in yet. Connect Instagram in Settings, or type it in My profile."><div className="px-5 pb-5"><Button asChild variant="outline" size="sm"><Link href="/profile">Add my audience</Link></Button></div></Panel>;
  const { women, men, ages = {}, cities = [] } = c.shared.audience;
  const rows: [string, number][] = [...([["Women", women], ["Men", men]] as [string, number | undefined][]).filter((r): r is [string, number] => r[1] !== undefined), ...AGES.flatMap((k) => (ages[k] === undefined ? [] : [[k, ages[k]] as [string, number]])), ...cities.map((x) => [x.name, x.pct] as [string, number])];
  return (
    <Panel title="Your audience" note={`${c.shared.source === "instagram" ? "From Instagram" : "From you"}, ${day(c.shared.at)}`}>
      <dl className="space-y-2 px-5 pb-5">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr_3.25rem] items-center gap-3 text-small"><dt className="truncate" title={k}>{k}</dt><dd aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${v}%` }} /></dd><dd className="text-right font-mono">{v}%</dd></div>)}
      </dl>
    </Panel>
  );
}
