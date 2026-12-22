"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Check, CircleHelp, TriangleAlert } from "lucide-react";
import { Channel, Chip } from "@/components/badges";
import { ChannelDashboard } from "@/components/channel-dashboard";
import { Trend } from "@/components/charts";
import { Gauge } from "@/components/gauge";
import { Segmented } from "@/components/segmented";
import { Empty, Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { day, inr, num, pct } from "@/lib/format";
import { PLATFORMS, usePlatform, type Platform } from "@/lib/platform";
import { AGES, country, type Overview, type SharedAudience } from "@/lib/share";
import { cn } from "@/lib/utils";
import { daysSince } from "@/lib/work";

/** The parts of the brands' ClientCreator (backend/app/schemas.py) this page shows. */
type Data = {
  platform: Platform; also?: Data[]; handle: string; followers: number; engagementRate: number | null; medianViews: number | null; qualityScore: number | null; ratePerReel: number; priceConfirmed: boolean; statsAt: number | null;
  scoreParts: { key: string; points: number | null }[]; usual: { views: number; engagement: number } | null; shared: { at: number; audience: SharedAudience; source: string | null; overview?: Overview | null } | null;
  analysis: { checks?: { label: string; ok: boolean | null; text: string }[]; fairPrice?: { min: number; max: number } | null; history: { day: string; followers: number }[]; postsPerWeek: number | null } | null;
};
const PARTS: Record<string, [string, string]> = {
  engagement: ["Reactions", "Likes and comments, next to creators your size"], reach: ["Views", "Reel views, next to creators your size"], audience: ["Audience check", "Signs of bought followers, likes or views"],
  steady: ["Steady results", "Whether most reels do well, or only a few"], active: ["Active", "Three or more posts a week gets full points"],
};

const STALE_DAYS = 7;

export function Report() {
  const platform = usePlatform();
  const router = useRouter();
  const asked = useSearchParams().get("channel");
  const query = useQuery({ queryKey: ["report", platform], queryFn: () => api<Data>(`/creator/report?platform=${platform}`) });
  return <>
    <PageHeader title="Analytics" actions={<Button variant="outline" asChild><Link href="/profile">Manage channels</Link></Button>}>
      Each channel is measured on its own. The same viewer can follow you on both.
    </PageHeader>
    <Loaded query={query}>{(primary) => {
      const all = [primary, ...(primary.also ?? [])].sort((a, b) => a.platform.localeCompare(b.platform));
      const c = all.find((x) => x.platform === asked) ?? all[0];
      const age = c.statsAt ? daysSince(c.statsAt) : null;
      return <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-subtle px-5 py-4">
          {all.length > 1
            ? <Segmented label="Channel" value={c.platform} onChange={(p) => router.replace(`/report?channel=${p}`, { scroll: false })} options={all.map((x) => ({ value: x.platform, label: <Channel platform={x.platform} /> }))} />
            : <Channel platform={c.platform} />}
          <p className="text-small text-body">
            <span className="font-medium text-foreground">@{c.handle.replace(/^@/, "")}</span> · {c.statsAt ? <>Public numbers read {day(c.statsAt)}{c.shared && <> · Dashboard import {day(c.shared.at)}</>}</> : "Not read yet"}
            {age !== null && age > STALE_DAYS && <Chip tone="warn" className="ml-2">{age} days old</Chip>}
          </p>
        </div>
        {c.statsAt || c.shared ? <Content c={c} /> : <Panel><Empty title="No numbers yet">We read public numbers once a day. Connect the channel in Settings to import dashboard insights too.</Empty></Panel>}
      </div>;
    }}</Loaded>
  </>;
}

function Content({ c }: { c: Data }) {
  const youtube = c.platform === "youtube";
  const a = c.analysis;
  const fair = a?.fairPrice;
  const asks = c.priceConfirmed ? c.ratePerReel : null;
  return (
    <div className="space-y-5">
      <Stats>
        <Stat label={youtube ? "Subscribers" : "Followers"} value={num(c.followers)} note={c.statsAt ? `Read ${day(c.statsAt)}` : undefined} />
        <Stat label={youtube ? "Views on a usual video" : "Views on a usual reel"} value={num(c.medianViews)} note={c.usual ? `Usual for your size: ${num(c.usual.views)}` : undefined} />
        <Stat label="Engagement rate" value={pct(c.engagementRate)} note={c.usual ? `Usual for your size: ${pct(c.usual.engagement)}` : undefined} />
        <Stat label="Posts a week" value={a?.postsPerWeek ?? "N/A"} />
      </Stats>
      <Audience c={c} />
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
            <Panel title={`Estimated price for one ${youtube ? "video" : "reel"}`} note="Compared with Indian creators of a similar size, using the views you really get. It's a guide, not your price.">
              <div className="px-5 pb-5">
                <p className="font-mono text-2xl font-medium">{inr(fair.min)} to {inr(fair.max)}</p>
                <p className="mt-2 text-body">{asks === null ? "You haven't set a price, so brands see an estimate." : asks > fair.max ? `You ask ${inr(asks)}. Brands see that this is above what your views are usually worth.` : asks < fair.min ? `You ask ${inr(asks)}. You could ask for more.` : `You ask ${inr(asks)}, which is in this range.`}</p>
                <p className="mt-1 text-small text-muted-foreground">Your own price is never changed by this estimate.</p>
                <Button asChild variant="outline" size="sm" className="mt-4"><Link href="/profile">Edit my price</Link></Button>
              </div>
            </Panel>
          )}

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
  const site = PLATFORMS[c.platform];
  if (!c.shared) return <Panel title="Your audience" note={`Not filled in yet. Connect ${site.label} in Settings, or type it in My profile.`}><div className="px-5 pb-5"><Button asChild variant="outline" size="sm"><Link href="/profile">Add my audience</Link></Button></div></Panel>;
  const { women, men, ages = {}, cities = [], countries = [] } = c.shared.audience;
  const rows: [string, number][] = [...([["Women", women], ["Men", men], ["Unspecified", c.shared.audience.unspecified], ["User specified", c.shared.audience.specified]] as [string, number | undefined][]).filter((r): r is [string, number] => r[1] !== undefined), ...AGES.flatMap((k) => (ages[k] === undefined ? [] : [[k, ages[k]] as [string, number]])), ...countries.map((x) => [country(x.code), x.pct] as [string, number]), ...cities.map((x) => [x.name, x.pct] as [string, number])];
  const o = c.shared.overview;
  return (
    <>
    {o && <div className="rounded-2xl border bg-card p-5"><ChannelDashboard data={o} label={site.label} /></div>}
    {!!rows.length && (
    <Panel title="Your audience" note={`${c.shared.source === "instagram" ? "From Instagram" : c.shared.source === "youtube" ? "YouTube · 90 days. Cities supplied by you" : "From you"}, ${day(c.shared.at)}`}>
      <dl className="space-y-2 px-5 pb-5">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[6rem_1fr_3.25rem] items-center gap-3 text-small"><dt className="truncate" title={k}>{k}</dt><dd aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${v}%` }} /></dd><dd className="text-right font-mono">{v}%</dd></div>)}
      </dl>
    </Panel>)}
    </>
  );
}
