"use client";

import { Check, CircleHelp, Lock, TriangleAlert } from "lucide-react";
import { AudienceChip, Chip } from "@/components/badges";
import { Bars, Trend } from "@/components/charts";
import { PostChart, PostGrid } from "@/components/marketing/profile-parts";
import { Gauge } from "@/components/gauge";
import { day, inr, isEstimate, num } from "@/lib/format";
import { AGES } from "@/lib/share";
import { fromRecord, summarise } from "@/lib/social";
import { cn } from "@/lib/utils";
import type { Analysis, ClientCreator, CreatorPublicPage } from "@/types";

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
const ChartBox = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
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
function Range({ low, high, mark, format }: { low: number; high: number; mark?: { label: string; value: number } | null; format: (n: number) => string }) {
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

const KINDS: Record<string, string> = { reels: "Reels", static: "Photos", carousels: "Carousels" };
const TIMES: Record<string, string> = { morning: "Morning (5 am to 12 pm)", afternoon: "Afternoon (12 to 5 pm)", evening: "Evening (5 to 9 pm)", night: "Night (9 pm to 5 am)" };

/** What an unlock adds to the contact details. */
export function CreatorReport({ creator: c, page }: { creator: ClientCreator; page: CreatorPublicPage | null }) {
  if (!c.statsAt) return null;
  if (!c.unlocked) {
    const youtube = c.platform === "youtube";
    return (
      <section className="rounded-xl border bg-subtle p-5">
        <h3 className="flex items-center gap-2 text-base"><Lock className="size-4 text-primary" /> Unlock also opens the full report</h3>
        <ul className="mt-3 grid gap-2 text-small text-body sm:grid-cols-2">
          {[...(c.audienceShared ? ["Their audience's age, gender and cities, from the creator"] : []), ...(youtube ? ["Their photo, bio and recent videos", ...(c.audienceShared ? [] : ["Who most likely watches"]), "Ads among recent videos", "Topics to be careful about"]
            : ["How many views to expect", "A fair price for those views", "Each audience check, explained", "Their photo, bio and recent posts", "What works: format and time of day", ...(c.audienceShared ? [] : ["Who most likely watches"])])].map((x) => <li key={x} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" /> {x}</li>)}
        </ul>
      </section>
    );
  }
  return c.analysis ? <Full c={c} a={c.analysis} page={page} /> : null;
}

/** The creator's own numbers from their app. Real data instead of a guess, but nobody has checked it, so it says so. */
export function SharedAudience({ creator: c }: { creator: ClientCreator }) {
  if (!c.shared) return null;
  const { women, men, ages = {}, cities = [] } = c.shared.audience;
  const groups: [string, [string, number][]][] = [
    ["Gender", [["Women", women], ["Men", men]].filter((x): x is [string, number] => x[1] != null)],
    ["Age", AGES.flatMap((a) => (ages[a] === undefined ? [] : [[a, ages[a]] as [string, number]]))],
    ["Top cities", cities.map((x) => [x.name, x.pct])],
  ];
  return (
    <section className="rounded-xl border p-5">
      <h3 className="text-base">Their audience</h3>
      <p className="mt-1 text-small text-muted-foreground">Shared by the creator on {day(c.shared.at)}. We haven&apos;t checked these numbers.</p>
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

function trend(p: number) {
  return p >= 25 ? "Rising: newer videos get clearly more views than older ones" : p <= -25 ? "Falling: newer videos get clearly fewer views than older ones" : "Steady over the last 3 months";
}

function Full({ c, a, page }: { c: ClientCreator; a: Analysis; page: CreatorPublicPage | null }) {
  const youtube = c.platform === "youtube";
  const word = youtube ? "video" : "reel";
  const asks = a.fairPrice && c.ratePerReel && !isEstimate(c) ? c.ratePerReel : null;
  const profile = page && fromRecord(c, page);
  const sum = profile && summarise(profile);
  const named = (rows: [string, number][], sign: string) => rows.slice(0, 6).map(([k, n]) => ({ label: short(sign + k), value: n }));
  const times = a.times?.filter((t) => t.posts >= 4) ?? []; // Fewer say nothing. The server picks the best time by the same rule.
  const known = a.checks?.filter((x) => x.ok !== null) ?? [];
  const facts: [string, string][] = [
    ...(a.postsPerWeek != null ? [["Posts a week", String(a.postsPerWeek)] as [string, string]] : []),
    ...(a.facts.follows != null ? [["Follows", `${num(a.facts.follows)} accounts`] as [string, string]] : []),
    ...(a.facts.totalViews != null ? [["Channel views", num(a.facts.totalViews)] as [string, string]] : []),
    ...(a.facts.since ? [["On YouTube since", day(a.facts.since)] as [string, string]] : []),
    ...(a.bestTime ? [["Best time to post", TIMES[a.bestTime]] as [string, string]] : []),
    ...(a.trendPct != null ? [["Views lately", trend(a.trendPct)] as [string, string]] : []),
    ...(a.watchers && !c.shared ? [["Who most likely watches", `${a.watchers[0].toUpperCase()}${a.watchers.slice(1)} (our AI's guess from their posts)`] as [string, string]] : []),
    ...(a.cautions.length ? [["Be aware of", `Their posts touch on ${a.cautions.join(", ").toLowerCase()}. Found by AI, so look before you decide.`] as [string, string]] : []),
  ];
  return (
    <>
      <div className="grid gap-5 @2xl:grid-cols-2">
        {a.expected && (
          <Box title="What one reel may bring" note="Half of their recent reels got views in this range. Ads can get fewer.">
            <Range low={a.expected.low} high={a.expected.high} format={num} mark={a.usualViews ? { label: "Usual for this size", value: a.usualViews } : null} />
            {a.reactions != null && <p className="mt-2 text-small text-body">And about <span className="font-mono font-medium text-foreground">{num(a.reactions)}</span> likes and comments.</p>}
          </Box>
        )}
        {a.fairPrice && (
          <Box title="Fair price for one reel" note="Our estimate: the market price for this follower count, moved by the views they really get.">
            <Range low={a.fairPrice.min} high={a.fairPrice.max} format={inr} mark={asks ? { label: "They ask", value: asks } : null} />
            <p className="mt-2 text-small text-body">{asks === null ? `Start near ${inr(a.fairPrice.min)}.` : asks > a.fairPrice.max ? "More than their views are usually worth. Offer less, or ask for an extra story." : asks < a.fairPrice.min ? "A good deal for their views." : "Fair for their views."}</p>
          </Box>
        )}
      </div>

      {!!a.checks?.length && (
        <Box title="Is the audience real?" note={known.length ? `${known.filter((x) => x.ok).length} of ${known.length} checks passed` : undefined}>
          <div aria-hidden className="flex gap-0.5">{a.checks.map((x) => <span key={x.label} className={cn("h-2 flex-1 first:rounded-l-full last:rounded-r-full", x.ok === null ? "bg-muted" : x.ok ? "bg-success" : "bg-destructive")} />)}</div>
          <ul className="mt-4 grid gap-x-6 gap-y-3 @2xl:grid-cols-2">
            {a.checks.map((x) => {
              const Icon = x.ok === null ? CircleHelp : x.ok ? Check : TriangleAlert;
              return <li key={x.label} className="flex gap-2.5 text-small"><Icon role="img" aria-label={x.ok === null ? "Not known yet" : x.ok ? "Fine" : "Warning"} className={cn("mt-0.5 size-4 shrink-0", x.ok === null ? "text-muted-foreground" : x.ok ? "text-success" : "text-destructive")} /><span><span className="font-medium">{x.label}</span><span className="block text-body">{x.text}</span></span></li>;
            })}
          </ul>
          <p className="mt-4 text-small text-muted-foreground">These are signs, not proof. Instagram doesn&apos;t let anyone list a creator&apos;s followers, so we don&apos;t show a made-up fake percentage. Ask for a screenshot of their audience insights before a big payment.</p>
        </Box>
      )}

      {profile && <section aria-label="Every recent post"><PostChart posts={profile.recent} /></section>}

      <div className="grid gap-5 @2xl:grid-cols-2">
        {!!a.formats?.length && <ChartBox title="What gets the most reactions" note="Usual likes and comments on one post"><Bars name="Likes and comments" format={num} rows={a.formats.map((f) => ({ label: KINDS[f.kind] ?? f.kind, value: f.reactions }))} /></ChartBox>}
        {times.length > 1 && <ChartBox title="When posts do best" note="Usual likes and comments, Indian time"><Bars name="Likes and comments" format={num} rows={times.map((t) => ({ label: t.part[0].toUpperCase() + t.part.slice(1), value: t.reactions }))} /></ChartBox>}
        {!!sum && sum.kinds.length > 1 && <ChartBox title="What they post" note={`Their last ${sum.counted} posts`}><Bars name="Posts" rows={sum.kinds.map((k) => ({ label: `${k.kind}s`, value: k.count }))} /></ChartBox>}
        <Box title="Ads" note={`Posts marked or worded as paid, out of the last ${a.posts}`}><Pair format={String} rows={[["Ads", a.ads], ["Other posts", a.posts - a.ads]]} /></Box>
        {!!sum?.mentions.length && <ChartBox title="Accounts they name" note="Posts naming each one. It can be a friend, a credit or a paid post."><Bars name="Posts" rows={named(sum.mentions, "@")} /></ChartBox>}
        {sum?.tags.length ? <ChartBox title="Hashtags they use" note="Posts using each one"><Bars name="Posts" rows={named(sum.tags, "#")} /></ChartBox>
          : !!a.hashtags.length && <Box title="Hashtags they use"><div className="flex flex-wrap gap-1.5">{a.hashtags.map((t) => <Chip key={t}>#{t}</Chip>)}</div></Box>}
      </div>

      {a.history.length >= 7 ? <ChartBox title="Followers over time"><Trend name="Followers" format={fine} height={200} rows={a.history.map((h) => ({ label: day(h.day), value: h.followers }))} /></ChartBox>
        : <Box title="Followers over time"><p className="text-small text-muted-foreground">The graph starts after 7 daily readings. We have {a.history.length} so far.</p></Box>}

      <Box title="Good to know"><dl className="grid gap-x-6 gap-y-3 @2xl:grid-cols-2">{facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 text-small">{v}</dd></div>)}</dl></Box>

      {profile ? (!!profile.recent.length && <Box title={`Recent ${youtube ? "videos" : "posts"}`}><PostGrid posts={profile.recent} platform={profile.platform} /></Box>) : !!a.top.length && (
        <Box title={`Their best recent ${word}s`}>
          <ul className="divide-y">
            {a.top.map((p) => (
              <li key={p.at + p.url} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-small">
                <a href={p.url} target="_blank" rel="noreferrer" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">{day(p.at)}</a>
                <span className="font-mono">{num(p.views)} views{p.times ? `, ${p.times}× usual` : ""}</span>
              </li>
            ))}
          </ul>
        </Box>
      )}
    </>
  );
}

/** Chart labels have room for about 12 letters. */
const short = (s: string) => (s.length > 12 ? `${s.slice(0, 11)}…` : s);
/** Enough digits that small changes in a big account don't all read the same: 2.641Cr. */
const fine = (n: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumSignificantDigits: 4 }).format(n);
