"use client";

import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { AudienceChip, Chip } from "@/components/badges";
import { ChannelDashboard } from "@/components/channel-dashboard";
import { Gauge } from "@/components/gauge";
import { Button } from "@/components/ui/button";
import { day } from "@/lib/format";
import { AGES, country } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { ClientCreator } from "@/types";

const PARTS = {
  engagement: ["Reactions", "Likes and comments, next to creators the same size"],
  reach: ["Views", "Reel views, next to creators the same size"],
  audience: ["Audience check", "Signs of bought followers, likes or views"],
  steady: ["Steady results", "Whether most reels do well, or only a few"],
  active: ["Active", "Three or more posts a week gets full points"],
} as const;

/** One titled box of the profile. */
export function Box({ title, note, className, children }: { title: string; note?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("min-w-0 rounded-xl border p-5", className)}>
      <h3 className="text-base">{title}</h3>
      {note && <p className="mt-1 text-small text-muted-foreground">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}
/** A chart brings its own side padding, so its box has none. */
export const ChartBox = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
  <section className="min-w-0 rounded-xl border"><div className="p-5 pb-4"><h3 className="text-base">{title}</h3>{note && <p className="mt-1 text-small text-muted-foreground">{note}</p>}</div>{children}</section>
);

/** Two bars on one scale: this creator in our green, what they are compared with in grey. */
export function Pair({ rows, format }: { rows: [mine: [string, number], other: [string, number]]; format: (n: number) => string }) {
  const max = Math.max(rows[0][1], rows[1][1], 1e-9);
  return (
    <dl className="space-y-2">
      {rows.map(([k, v], i) => (
        <div key={k} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-small">
          <dt className="text-muted-foreground">{k}</dt>
          <dd aria-hidden className="h-2"><span className={cn("block h-full rounded-r", i ? "bg-[#a4a8b3]" : "bg-primary")} style={{ width: `${(v / max) * 100}%` }} /></dd>
          <dd className="min-w-16 text-right font-mono">{format(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A low-to-high range on a line from zero, with one number marked on it. */
export function Range({ low, high, mark, format }: { low: number; high: number; mark?: { label: string; value: number } | null; format: (n: number) => string }) {
  const at = (n: number) => `${(n / (Math.max(high, mark?.value ?? 0) * 1.08)) * 100}%`;
  return (
    <div>
      <p className="font-mono text-lg font-medium">{format(low)} to {format(high)}</p>
      <div aria-hidden className="relative mt-4 h-3 rounded-full bg-muted">
        <span className="absolute inset-y-0 rounded-full bg-primary" style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }} />
        {mark && <span className="absolute -inset-y-1.5 w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card" style={{ left: at(mark.value) }} />}
      </div>
      {mark && <p className="mt-3 flex items-center gap-2 text-small"><span aria-hidden className="h-4 w-1 rounded-full bg-foreground" /> {mark.label} <span className="font-mono font-medium">{format(mark.value)}</span></p>}
    </div>
  );
}

/** The score and what it is made of. Free to see, so an owner knows whom to unlock. */
export function ScoreCard({ creator: c }: { creator: ClientCreator }) {
  if (!c.statsAt) return null;
  if (c.qualityScore === null) {
    return (
      <section className="rounded-xl border p-5">
        <h3 className="text-base">No score yet</h3>
        <p className="mt-1 text-body">{c.platform === "youtube" ? "YouTube has to approve scores before we can show them." : "There aren't enough recent posts with public numbers to score this creator fairly."}</p>
      </section>
    );
  }
  return (
    <section className="rounded-xl border p-5" aria-label="Creator score">
      <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex flex-col items-center gap-2"><Gauge value={c.qualityScore} /><AudienceChip audience={c.audience} /></div>
        <dl className="space-y-3">
          {c.scoreParts?.map(({ key, points }) => (
            <div key={key} className="grid grid-cols-[1fr_auto] gap-x-3 text-small">
              <dt><span className="font-medium">{PARTS[key][0]}</span><span className="block text-xs text-muted-foreground">{PARTS[key][1]}</span></dt>
              <dd className="font-mono">{points ?? "N/A"}</dd>
              <div aria-hidden className="col-span-2 mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${points ?? 0}%` }} /></div>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">65 is usual for an Indian creator this size. Worked out from public numbers, not given by the creator.</p>
      {!!c.bestFor?.length && <div className="mt-4 border-t pt-4"><h3 className="text-base">Could suit</h3><div className="mt-2 flex flex-wrap gap-1.5">{c.bestFor.map((b) => <Chip key={b}>{b}</Chip>)}</div></div>}
    </section>
  );
}

export const KINDS: Record<string, string> = { reels: "Reels", static: "Photos", carousels: "Carousels" };

/** What an unlock adds to the contact details: a list of it before, the way in after. */
export function CreatorReport({ creator: c }: { creator: ClientCreator }) {
  if (!c.statsAt) return null;
  if (!c.unlocked) {
    const youtube = c.platform === "youtube";
    return (
      <section className="rounded-xl border bg-subtle p-5">
        <h3 className="flex items-center gap-2 text-base"><Lock className="size-4 text-primary" /> Unlock also opens the full report</h3>
        <ul className="mt-3 grid gap-2 text-small text-body sm:grid-cols-2">
          {[...(c.audienceShared ? ["Their audience's age, gender and cities, from the creator"] : []), ...(youtube ? ["Their photo, bio and recent videos", "What they are like and how to work with them", ...(c.audienceShared ? [] : ["Who most likely watches"]), "Ads among recent videos", "Topics to be careful about"]
            : ["How many views to expect", "A fair price for those views", "Each audience check, explained", "Results by format, and on paid posts", "What they are like and how to work with them", "Their photo, bio and recent posts", "What works: format and time of day", ...(c.audienceShared ? [] : ["Who most likely watches"])])].map((x) => <li key={x} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" /> {x}</li>)}
        </ul>
      </section>
    );
  }
  if (!c.analysis) return null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-subtle p-5">
      <div><h3 className="text-base">Full report</h3><p className="mt-1 text-small text-body">Engagement, paid posts, audience, growth, brands and every recent post.</p></div>
      <Button asChild><Link href={`/app/creator/${c.id}`}>Open the full report</Link></Button>
    </section>
  );
}

/** The creator's own numbers from their app. Real data instead of a guess, but nobody has checked it, so it says so. */
export function SharedAudience({ creator: c }: { creator: ClientCreator }) {
  if (!c.shared) return null;
  const { women, men, ages = {}, cities = [], countries = [] } = c.shared.audience;
  const groups: [string, [string, number][]][] = [
    ["Gender", [["Women", women], ["Men", men], ["Unspecified", c.shared.audience.unspecified], ["User specified", c.shared.audience.specified]].filter((x): x is [string, number] => x[1] != null)],
    ["Age", AGES.flatMap((a) => (ages[a] === undefined ? [] : [[a, ages[a]] as [string, number]]))],
    ["Top countries", countries.map((x) => [country(x.code), x.pct])],
    ["Top cities", cities.map((x) => [x.name, x.pct])],
  ];
  return (
    <section className="rounded-xl border p-5">
      {c.shared.overview && <ChannelDashboard data={c.shared.overview} label={c.platform === "youtube" ? "YouTube" : "Instagram"} />}
      {groups.some(([, rows]) => rows.length) && <><h3 className="mt-4 text-base">{c.platform === "youtube" ? "YouTube audience" : "Instagram audience"}</h3>
      <p className="mt-1 text-small text-muted-foreground">{c.shared.source === "instagram" ? `Read from Instagram with the creator's permission on ${day(c.shared.at)}.` : c.shared.source === "youtube" ? `Read from YouTube with the creator's permission on ${day(c.shared.at)}. 90-day window. Cities are supplied by the creator.` : `Shared by the creator on ${day(c.shared.at)}. We haven't checked these numbers.`}</p></>}
      <div className="mt-4 grid gap-x-8 gap-y-5 @2xl:grid-cols-3">
        {groups.filter(([, rows]) => rows.length).map(([title, rows]) => (
          <div key={title}>
            <h4 className="font-medium">{title}</h4>
            <dl className="mt-2 space-y-2">
              {rows.map(([k, v], i) => (
                <div key={i} className="grid grid-cols-[5rem_1fr_3.25rem] items-center gap-3 text-small">
                  <dt className="truncate" title={k}>{k}</dt>
                  <dd aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${v}%` }} /></dd>
                  <dd className="text-right font-mono">{v}%</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The same creator's other platform, on the same page: followers or subscribers, then its own audience and last 28 days. */
export function AlsoOn({ creator: c }: { creator: ClientCreator }) {
  if (!c.also?.length) return null;
  return (
    <div className="space-y-4">
      {c.also.map((o) => {
        const youtube = o.platform === "youtube";
        return (
          <section key={o.id} className="rounded-xl border p-5">
            <h3 className="text-base">Also on {youtube ? "YouTube" : "Instagram"}</h3>
            <p className="mt-1 text-body">{o.handle} · <span className="font-mono">{o.followers.toLocaleString("en-IN")}</span> {youtube ? "subscribers" : "followers"}</p>
            {o.shared ? <div className="mt-4"><SharedAudience creator={o} /></div>
              : <p className="mt-2 text-small text-muted-foreground">{o.unlocked ? "They haven't connected this account's dashboard yet." : "Unlock this creator to see this account's audience and last 28 days."}</p>}
          </section>
        );
      })}
    </div>
  );
}
