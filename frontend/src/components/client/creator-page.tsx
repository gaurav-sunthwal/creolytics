"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, CircleHelp, ExternalLink, TriangleAlert } from "lucide-react";
import { useClient } from "@/components/app-provider";
import { Chip, LastVerified, type Tone } from "@/components/badges";
import { Bars, Columns } from "@/components/charts";
import { ChannelDashboard } from "@/components/channel-dashboard";
import { MediaKit } from "./media-kit";
import { CreatorNotes, ProfileReading } from "@/components/client/creator-notes";
import { KeyNumbers } from "@/components/client/key-numbers";
import { OfferButton } from "@/components/client/offer";
import { WriteToCreator } from "@/components/client/outreach";
import { AlsoOn, Box, ChartBox, KINDS, Pair, Range, ScoreCard, SharedAudience } from "@/components/client/report";
import { Contact } from "@/components/client/unlock";
import { GrowthChart, Part, PostChart, PostGrid, SectionNav } from "@/components/marketing/profile-parts";
import { Empty, Loaded } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { count, day, inr, isEstimate, num, pct, rate } from "@/lib/format";
import { findings, lastDays, level, rangesFor } from "@/lib/insights";
import { profileKit, type Kit } from "@/lib/media-kit";
import { costPerThousand } from "@/lib/plan";
import { creatorService, type Detail } from "@/lib/services/creators";
import { fromRecord, PLATFORMS, summarise } from "@/lib/social";
import { cn } from "@/lib/utils";
import type { Analysis, ClientCreator, CreatorPublicPage, Insights } from "@/types";

const SECTIONS = [
  { id: "overview", label: "Overview" }, { id: "engagement", label: "Engagement" }, { id: "paid", label: "Paid posts and price" }, { id: "content", label: "Content" },
  { id: "audience", label: "Audience" }, { id: "growth", label: "Growth" }, { id: "brands", label: "Brands" },
];
const TIMES: Record<string, string> = { morning: "Morning (5 am to 12 pm)", afternoon: "Afternoon (12 to 5 pm)", evening: "Evening (5 to 9 pm)", night: "Night (9 pm to 5 am)" };
const AI_NOTE = "Our AI's opinion from their bio and captions. Look at their posts before you decide.";

/** Everything one credit buys, on one page that can be saved as a PDF. */
export function CreatorPage({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["creator", id], queryFn: () => creatorService.get(id) });
  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <Link className="focus-ring text-sm font-medium text-primary hover:underline" href="/app/discover">Back to Discover</Link>
    </div>
    <Loaded query={query}>{data => (
    <div className="@container rounded-2xl border bg-card p-4 sm:p-6 print:border-0 print:p-0 print:[print-color-adjust:exact] print:[&_section_section]:break-inside-avoid">
      {data.creator.unlocked ? <CreatorProfile creator={data.creator} page={data.page} mediaKit={data.mediaKit} insight={data} /> :
        <Empty title="This report is locked" action={<Button asChild variant="outline"><Link href={`/app/discover?q=${encodeURIComponent(data.creator.handle)}`}>Find this creator</Link></Button>}>
          Unlock this creator in Discover to open their full report.
        </Empty>}
    </div>
  )}</Loaded></>;
}

/** The same view in Discover and in a direct report link, including older records. */
export function CreatorProfile({ creator: c, page, mediaKit, actions, benchmark, unlock, preview, live, insight }: {
  /** Read from the site just now, so there is no record here to note, offer or unlock. */ live?: boolean;
  unlock?: React.ReactNode; preview?: boolean; insight?: Pick<Detail, "keyNumbers" | "signs" | "newScore">;
  creator: ClientCreator; page: CreatorPublicPage | null; mediaKit: Kit | null;
  actions?: React.ReactNode; benchmark?: React.ReactNode;
}) {
  const company = useClient()?.company ?? "our company";
  if (!c.unlocked && !unlock) return null;
  const kit = profileKit(c, c.unlocked ? mediaKit : null);
  if (c.unlocked) Object.assign(kit.rates, c.confirmedRates);
  const profile = page && fromRecord(c, page);
  const yt = c.platform === "youtube";
  const a = c.analysis;
  const hasPosts = !!profile?.recent.length;
  const recent = hasPosts ? <PostChart posts={profile.recent} usual={a?.usualViews} /> :
    c.recentPosts.length ? <Columns name="Views" format={num} rows={c.recentPosts.map(p => ({ label: p.label, value: p.views }))} /> : null;
  const chart = recent ? <section className="min-w-0"><h3 className="mb-4 text-lg">Recent {yt ? "videos" : "posts"}</h3>{recent}</section> : null;
  const performance = [
    ["Posts", c.posts || null], [yt ? "Average video views" : "Average Reel views", c.avgReelViews],
    ["30-day growth", c.followerGrowth30d == null ? null : pct(c.followerGrowth30d)],
    ["Engagement", c.engagementRate == null ? null : pct(c.engagementRate)],
    ["Channel views", a?.facts.totalViews], ["Posts a week", a?.postsPerWeek],
  ] as const;
  const known = performance.flatMap(([k, v]): [string, string][] => v == null ? [] : [[k, typeof v === "number" ? num(v) : v]]);
  const hasPartnerships = !!c.brands?.length || profile?.recent.some(p => p.ad);
  const hasEstimates = (c.ratePerReel != null && c.ratePerReel > 0 && isEstimate(c)) || (!yt && c.ratePerStory != null && c.ratePerStory > 0 && isEstimate(c, "story"));
  const channels = [c, ...(c.also ?? [])];
  const dashboards = channels.filter(x => x.shared?.overview);
  const summary = c.bio || page?.bio || c.summary || undefined;
  return <MediaKit key={c.id} kit={kit} unlock={c.unlocked ? undefined : unlock} person={{ ...c, summary }} chartFallback={chart}
    offer={live ? { title: "Not in Discover yet", text: "Ask us to add them. Our team then looks for their rates and contact details, and tells you when they are ready." } : undefined}
    actions={preview ? undefined : live ? actions : <>
      {c.unlocked && <Contact creator={c} />}
      {c.unlocked && <WriteToCreator creator={c} company={company} />}
      <OfferButton creator={c} />
      {actions}
    </>}
    sections={{
      Overview: <>
        {insight && <KeyNumbers detail={insight} />}
        {insight && !preview && !live && <CreatorNotes creatorId={c.id} />}
        {insight && !preview && c.unlocked && <ProfileReading creatorId={c.id} />}
        {channels.length > 1 && <section>
          <h3 className="mb-3 text-lg">Connected channels</h3>
          <div className="grid gap-4 @xl:grid-cols-2">{channels.map(x => <article key={x.id} className="min-w-0 rounded-xl border p-4">
            <h4 className="font-medium">{x.platform === "youtube" ? "YouTube" : "Instagram"} · {x.handle}</h4>
            <p className="mt-2 text-body"><strong className="text-foreground">{num(x.followers)}</strong> {x.platform === "youtube" ? "subscribers" : "followers"}{x.medianViews != null && <> · <strong className="text-foreground">{num(x.medianViews)}</strong> median views</>}</p>
            {x.id !== c.id && x.bio && <p className="mt-2 text-small text-body">{x.bio}</p>}
          </article>)}</div>
          <p className="mt-2 text-xs text-muted-foreground">Audiences may overlap. Each channel is measured separately.</p>
        </section>}
        {c.unlocked && dashboards.length > 0 && <section className="space-y-4">
          <h3 className="text-lg">Campaign potential</h3>
          {dashboards.map(x => {
            const data = x.shared!.overview!;
            const site = x.platform === "youtube" ? "YouTube" : "Instagram";
            const quote = kit.rates[x.platform === "youtube" ? "youtube" : "reel"];
            const typicalCost = quote && x.medianViews && x.medianViews > 0 ? quote * 1000 / x.medianViews : null;
            const signals = [["Views", data.views], ["Accounts reached", data.reach], ["Shares", data.shares], ["Saves", data.saves], ["Minutes watched", data.minutesWatched], ["New subscribers", data.subscribersGained]] as const;
            return <div key={x.id} className="rounded-xl bg-secondary p-5">
              <h4 className="font-medium">{site} · {data.days} days through the latest import on {day(data.at)}</h4>
              <dl className="mt-4 grid grid-cols-2 gap-4 @xl:grid-cols-4">{signals.map(([k,v]) => v != null && <div key={k}><dt className="text-small text-body">{k}</dt><dd className="mt-1 font-mono text-xl">{num(v)}</dd></div>)}</dl>
              {typicalCost != null && <p className="mt-4 text-sm"><strong>{inr(typicalCost)} per 1,000 views</strong> at the quoted {inr(quote)} fee and {num(x.medianViews!)} historical median views. Actual results can vary.</p>}
              <p className="mt-3 text-small text-body">{x.platform === "youtube" ? "For a product walkthrough, compare watch time and average viewing duration in Performance." : "For awareness, check reach and shares. For product consideration, compare saves and profile visits."} Track sales separately with a campaign link or code.</p>
            </div>;
          })}
        </section>}
        {c.unlocked && !chart && !Object.keys(kit.rates).length && !kit.groups.some(g => g.tab === "Overview" || g.key === "insights") &&
          (known.length ? <Facts rows={known} /> : <p className="text-body">Performance and booking details are not available yet.</p>)}
        {c.notes && <Box title="Analyst note">{c.notes}</Box>}
        {c.unlocked && c.qualityScore != null && <ScoreCard creator={c} />}
      </>,
      Audience: c.shared || c.also?.length ? <div className="space-y-4">{c.shared && <SharedAudience creator={c} />}<AlsoOn creator={c} /></div> : null,
      Performance: known.length || a?.history.length || chart || dashboards.length || c.also?.length ? <div className="space-y-6">
        {dashboards.map(x => <ChannelDashboard key={x.id} data={x.shared!.overview!} label={x.platform === "youtube" ? "YouTube" : "Instagram"} />)}
        {!!known.length && <Facts rows={known} />}
        {chart}
        {a && a.history.length >= 7 && <Growth c={c} a={a} />}
        {a && <Breakdown a={a} ads={false} />}
        {c.also?.map(x => <section className="space-y-4" key={x.id}>
          <h3 className="text-lg">{x.platform === "youtube" ? "YouTube" : "Instagram"} · {x.handle}</h3>
          {x.recentPosts.some(p => p.views != null) && <Columns name="Views" format={num} rows={x.recentPosts.filter(p => p.views != null).map(p => ({ label: p.label, value: p.views }))} />}
          {x.analysis && x.analysis.history.length >= 7 && <Growth c={x} a={x.analysis} />}
        </section>)}
      </div> : null,
      Work: hasPosts ? <PostGrid posts={profile.recent} platform={profile.platform} /> :
        c.recentPosts.length ? <section>
          <h3 className="mb-3 text-lg">Recent {yt ? "videos" : "posts"}</h3>
          <ul className="divide-y rounded-xl border">{c.recentPosts.map((p, i) => <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-3">
            {p.url ? <a href={p.url} className="font-medium text-primary underline" target="_blank" rel="noreferrer">{p.label}</a> : <span className="font-medium">{p.label}</span>}
            <span className="font-mono text-small text-body">{num(p.views)} views · {num(p.likes)} likes · {num(p.comments)} comments</span>
          </li>)}</ul>
          {!c.unlocked && <p className="mt-2 text-small text-body">Links to each post open after an unlock.</p>}
        </section> : null,
      Partnerships: hasPartnerships ? <Brands c={c} profile={profile} mentions={[]} /> : null,
      Pricing: hasEstimates || benchmark ? <>
        {hasEstimates && <Box title="Estimated rates" note="These estimates are excluded from the budget calculator.">
          {isEstimate(c) && c.ratePerReel != null && c.ratePerReel > 0 && <p>{yt ? "Video" : "Reel"} {rate(c)}</p>}
          {!yt && isEstimate(c, "story") && c.ratePerStory != null && c.ratePerStory > 0 && <p>Story {rate(c, "story")}</p>}
        </Box>}
        {benchmark}
      </> : null,
    }}>
    {a && <Report c={c} a={a} page={page} />}
    {c.unlocked && !a && !!c.also?.length && <AlsoOn creator={c} />}
  </MediaKit>;
}

const LEVELS: Record<string, [string, Tone]> = { above: ["Above usual", "good"], usual: ["Usual", "grey"], below: ["Below usual", "warn"] };
function Level({ value, usual }: { value: number | null | undefined; usual: number | null | undefined }) {
  const l = level(value, usual);
  return l && <Chip tone={LEVELS[l][1]}>{LEVELS[l][0]}</Chip>;
}

const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => (
  <dl className="grid gap-x-6 gap-y-4 @2xl:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5">{v}</dd></div>)}</dl>
);
const Chips = ({ items }: { items: string[] }) => <span className="flex flex-wrap gap-1.5">{items.map((x) => <Chip key={x} className="max-w-full whitespace-normal">{x}</Chip>)}</span>;
/** Drops the rows we have nothing for. */
const filled = (rows: [string, string | string[]][]) => rows.filter(([, v]) => v.length).map(([k, v]): [string, React.ReactNode] => [k, typeof v === "string" ? v : <Chips key={k} items={v} />]);

function Report({ c, a, page }: { c: ClientCreator; a: Analysis; page: CreatorPublicPage | null }) {
  const youtube = c.platform === "youtube";
  const site = youtube ? PLATFORMS.youtube : PLATFORMS.instagram;
  const word = youtube ? "video" : "reel";
  const profile = page && fromRecord(c, page);
  const sum = profile && summarise(profile);
  const good = findings(c, a);
  const stats: [string, string, React.ReactNode][] = [
    [site.followers, num(c.followers), a.gained30d != null ? `${a.gained30d >= 0 ? "+" : "-"}${num(Math.abs(a.gained30d))} in 30 days` : a.facts.follows != null ? `Follows ${num(a.facts.follows)}` : ""],
    youtube ? ["Channel views", num(a.facts.totalViews ?? null), a.facts.since ? `Since ${day(a.facts.since)}` : ""] : ["Engagement rate", pct(c.engagementRate), <Level key="e" value={c.engagementRate} usual={c.usual?.engagement} />],
    [`Views on a usual ${word}`, num(c.medianViews ?? null), <Level key="v" value={c.medianViews} usual={c.usual?.views} />],
    ["Posts a week", a.postsPerWeek == null ? "N/A" : String(a.postsPerWeek), `${num(c.posts)} in total`],
  ];
  return (
    <>
      <header className="flex flex-wrap items-center gap-4">
        <h2 className="text-2xl">{site.label} report</h2>
        {c.statsAt && <LastVerified at={c.statsAt} fetched />}
        <Button asChild variant="outline"><a href={site.url + c.handle.replace(/^@/, "")} target="_blank" rel="noreferrer"><ExternalLink /> Open on {site.label}</a></Button>
        {page?.bio && <p className="w-full whitespace-pre-line break-words">{page.bio}</p>}
      </header>

      <div className="mt-8 grid gap-x-12 gap-y-8 *:min-w-0 @4xl:grid-cols-[190px_1fr] print:block">
        <SectionNav items={SECTIONS} />
        <div>
          <Part id="overview" title="Overview">
            <div className="space-y-5">
              <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border @4xl:grid-cols-4">
                {stats.map(([label, value, note]) => <div key={label} className="bg-card p-5"><dt className="text-small text-body">{label}</dt><dd><span className="block text-[28px] leading-tight font-semibold tracking-[-0.03em]">{value}</span><span className="mt-1 block text-small text-muted-foreground">{note}</span></dd></div>)}
              </dl>
              {good.length > 0 && (
                <Box title="What stands out">
                  <ul className="grid gap-x-8 gap-y-4 @2xl:grid-cols-2">
                    {good.map((f) => <Mark key={f.title} ok={f.good} title={f.title}>{f.text}</Mark>)}
                  </ul>
                </Box>
              )}
              <ScoreCard creator={c} />
              <About c={c} a={a} />
            </div>
          </Part>

          <Part id="engagement" title="Engagement" note={youtube ? undefined : "Averages leave out posts under a week old, which are still collecting views and likes."}>
            <div className="space-y-5">
              <Breakdown a={a} ads={false} />
              {!youtube && (
                <Box title="Ratios">
                  <Facts rows={[
                    ["Comments for every 100 likes", <Big key="c" value={a.commentsPer100Likes == null ? "N/A" : String(a.commentsPer100Likes)} />],
                    ["Reel views for every 100 followers", <Big key="v" value={c.medianViews && c.followers ? num(Math.round((c.medianViews / c.followers) * 1000) / 10) : "N/A"}><Level value={c.medianViews} usual={c.usual?.views} /></Big>],
                  ]} />
                </Box>
              )}
              {a.expected && (
                <Box title="What one reel may bring" note="Half of their recent reels got views in this range.">
                  <Range low={a.expected.low} high={a.expected.high} format={num} mark={a.usualViews ? { label: "Usual for this size", value: a.usualViews } : null} />
                  {a.reactions != null && <p className="mt-2 text-small text-body">And about <span className="font-mono font-medium text-foreground">{num(a.reactions)}</span> likes and comments.</p>}
                </Box>
              )}
              {profile && <PostChart posts={profile.recent} usual={a.usualViews} />}
              <div className="grid gap-5 @2xl:grid-cols-2">
                {(a.formats?.length ?? 0) > 1 && <ChartBox title="What gets the most reactions" note="Usual likes and comments on one post"><Bars name="Likes and comments" format={num} rows={a.formats!.map((f) => ({ label: KINDS[f.kind] ?? f.kind, value: f.reactions }))} /></ChartBox>}
                <BestTimes a={a} />
              </div>
            </div>
          </Part>

          <Part id="paid" title="Paid posts and price"><Paid c={c} a={a} /></Part>

          <Part id="content" title="Content" note={c.summary || undefined}>
            <div className="space-y-5">
              <div className="grid gap-5 @2xl:grid-cols-2">
                {!!sum && sum.kinds.length > 1 && <ChartBox title="What they post" note={`Their last ${sum.counted} posts`}><Bars name="Posts" rows={sum.kinds.map((k) => ({ label: `${k.kind}s`, value: k.count }))} /></ChartBox>}
                {sum?.tags.length ? <ChartBox title="Hashtags they use" note="Posts using each one"><Bars name="Posts" rows={named(sum.tags, "#")} /></ChartBox>
                  : !!a.hashtags.length && <Box title="Hashtags they use"><Chips items={a.hashtags.map((t) => `#${t}`)} /></Box>}
              </div>
              {profile?.recent.length ? <PostGrid posts={profile.recent} platform={profile.platform} /> : <p className="text-body">We haven&apos;t read their posts yet.</p>}
            </div>
          </Part>

          <Part id="audience" title="Audience">
            <div className="space-y-5">
              {c.shared ? <SharedAudience creator={c} /> : <LikelyAudience i={a.insights} watchers={a.watchers} platform={site.label} />}
              <AlsoOn creator={c} />
              <Checks a={a} />
            </div>
          </Part>

          <Part id="growth" title="Growth"><Growth c={c} a={a} /></Part>

          <Part id="brands" title="Brands"><Brands c={c} profile={profile} mentions={sum?.mentions ?? []} /></Part>
        </div>
      </div>
    </>
  );
}

const Big = ({ value, children }: { value: string; children?: React.ReactNode }) => <span className="flex flex-wrap items-center gap-2"><span className="font-mono text-lg font-medium">{value}</span>{children}</span>;

function Mark({ ok, title, children }: { ok: boolean | null; title: string; children: React.ReactNode }) {
  const Icon = ok === null ? CircleHelp : ok ? Check : TriangleAlert;
  return (
    <li className="flex gap-2.5 text-small">
      <Icon role="img" aria-label={ok === null ? "Not known yet" : ok ? "Good" : "Warning"} className={cn("mt-0.5 size-4 shrink-0", ok === null ? "text-muted-foreground" : ok ? "text-success" : "text-destructive")} />
      <span><span className="font-medium">{title}</span><span className="block text-body">{children}</span></span>
    </li>
  );
}

function About({ c, a }: { c: ClientCreator; a: Analysis }) {
  const i = a.insights;
  const rows = filled([
    ["Type of creator", i?.archetype ? `${i.archetype}. ${i.why}` : ""], ["Comes across as", i?.personality ?? ""], ["Posts about", i?.themes ?? []], ["Cares about", i?.values ?? []],
    ["Tone", i?.tone ?? ""], ["Style", i?.style ?? ""], ["Good for", i?.goals ?? []], ["Could suit", c.qualityScore === null ? c.bestFor ?? [] : []],
    ["Be careful about", a.cautions],
  ]);
  if (!rows.length && !i?.integrations.length) return null;
  return (
    <Box title="What they are like" note={AI_NOTE}>
      <Facts rows={rows} />
      {!!i?.integrations.length && <div className="mt-5 border-t pt-5"><h4 className="font-medium">Ways to show your product</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-body">{i.integrations.map((x) => <li key={x}>{x}</li>)}</ul></div>}
    </Box>
  );
}

/** Averages per format. Instagram gives views only for reels. */
function Breakdown({ a, ads }: { a: Analysis; ads: boolean }) {
  const rows = a.breakdown?.filter((b) => b.ads === ads) ?? [];
  if (!rows.length) return null;
  return (
    <section className="overflow-hidden rounded-xl border">
      <h3 className="p-5 pb-3 text-base">{ads ? "Averages on paid posts" : "Averages by format"}</h3>
      <Table>
        <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="pl-5">Format</TableHead>{["Posts", "Views", "Likes", "Comments", "Engagement"].map((h) => <TableHead key={h} className="text-right last:pr-5">{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {rows.map((b) => (
            <TableRow key={b.kind}>
              <TableCell className="pl-5 font-medium">{KINDS[b.kind] ?? b.kind}</TableCell>
              {[String(b.posts), num(b.views), num(b.likes), num(b.comments), b.rate === null ? "N/A" : `${b.rate}%`].map((v, i) => <TableCell key={i} className="text-right font-mono last:pr-5">{v}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

function BestTimes({ a }: { a: Analysis }) {
  const times = a.times?.filter((t) => t.posts >= 4) ?? []; // Fewer say nothing. The server picks the best time by the same rule.
  if (times.length < 2) return null;
  return <ChartBox title="When posts do best" note={a.bestTime ? `${TIMES[a.bestTime]}, Indian time` : "Usual likes and comments, Indian time"}><Bars name="Likes and comments" format={num} rows={times.map((t) => ({ label: t.part[0].toUpperCase() + t.part.slice(1), value: t.reactions }))} /></ChartBox>;
}

function Paid({ c, a }: { c: ClientCreator; a: Analysis }) {
  const youtube = c.platform === "youtube";
  const asks = a.fairPrice && c.ratePerReel && !isEstimate(c) ? c.ratePerReel : null;
  const thousand = costPerThousand(c);
  return (
    <div className="space-y-5">
      <Breakdown a={a} ads />
      <div className="grid gap-5 @2xl:grid-cols-2">
        <Box title="How many posts are paid" note={`Marked or worded as paid, out of the last ${a.posts}`}><Pair format={String} rows={[["Paid", a.ads], ["Other posts", a.posts - a.ads]]} /></Box>
        {c.adViews != null && c.normalViews != null && <Box title="Do their ads get watched?"><Pair format={num} rows={[["Views on ads", c.adViews], ["Other videos", c.normalViews]]} /></Box>}
        <Box title="Rates" note={c.priceConfirmed ? "Confirmed by the creator." : isEstimate(c) ? "Estimates from market rates. Ask the creator for their price." : undefined}>
          <Facts rows={[[youtube ? "One video" : "One reel", rate(c)], ...(youtube ? [] : [["One story", rate(c, "story")] as [string, string]]), ["Per 1,000 views", thousand === null ? "N/A" : inr(thousand)]]} />
        </Box>
        {a.fairPrice && (
          <Box title="Fair price for one reel" note="Our estimate: the market price for this follower count, moved by the views they really get.">
            <Range low={a.fairPrice.min} high={a.fairPrice.max} format={inr} mark={asks ? { label: "They ask", value: asks } : null} />
            <p className="mt-2 text-small text-body">{asks === null ? `Start near ${inr(a.fairPrice.min)}.` : asks > a.fairPrice.max ? "More than their views are usually worth. Offer less, or ask for an extra story." : asks < a.fairPrice.min ? "A good deal for their views." : "Fair for their views."}</p>
          </Box>
        )}
      </div>
    </div>
  );
}

function LikelyAudience({ i, watchers, platform }: { i?: Insights | null; watchers: string; platform: string }) {
  const rows = filled([["Who", watchers && watchers[0].toUpperCase() + watchers.slice(1)], ["Age", i?.ages ?? []], ["Gender", i?.gender ?? ""], ["Places", i?.places ?? []], ["Languages", i?.languages ?? []], ["Interests", i?.interests ?? []]]);
  return (
    <Box title="Who most likely watches" note={`${rows.length ? "Our AI's guess from their posts, most likely first. " : ""}${platform} shows real age, gender and city only to the creator. Ask them for a screenshot before a big payment.`}>
      {rows.length ? <Facts rows={rows} /> : <p className="text-body">We don&apos;t have a guess for this creator yet.</p>}
    </Box>
  );
}

function Checks({ a }: { a: Analysis }) {
  if (!a.checks?.length) return null;
  const known = a.checks.filter((x) => x.ok !== null);
  return (
    <Box title="Is the audience real?" note={known.length ? `${known.filter((x) => x.ok).length} of ${known.length} checks passed` : undefined}>
      <div aria-hidden className="flex gap-0.5">{a.checks.map((x) => <span key={x.label} className={cn("h-2 flex-1 first:rounded-l-full last:rounded-r-full", x.ok === null ? "bg-muted" : x.ok ? "bg-success" : "bg-destructive")} />)}</div>
      <ul className="mt-4 grid gap-x-6 gap-y-3 @2xl:grid-cols-2">{a.checks.map((x) => <Mark key={x.label} ok={x.ok} title={x.label}>{x.text}</Mark>)}</ul>
      <p className="mt-4 text-small text-muted-foreground">These are signs, not proof. Instagram doesn&apos;t let anyone list a creator&apos;s followers, so we don&apos;t show a made-up fake percentage.</p>
    </Box>
  );
}

function Growth({ c, a }: { c: ClientCreator; a: Analysis }) {
  const ranges = rangesFor(a.history);
  const [picked, setPicked] = useState<string>();
  const range = ranges.find(([l]) => l === picked) ?? ranges.at(-1);
  if (a.history.length < 7 || !range) return <p className="text-body">The graph starts after 7 daily readings. We have {a.history.length} so far, because {c.platform === "youtube" ? "YouTube" : "Instagram"} doesn&apos;t share past follower counts.</p>;
  return (
    <div className="space-y-5">
      {c.followerGrowth30d !== null && <Facts rows={[["Growth in 30 days", <Big key="g" value={`${c.followerGrowth30d > 0 ? "+" : ""}${pct(c.followerGrowth30d)}`} />], ...(a.gained30d != null ? [["New followers in 30 days", <Big key="n" value={`${a.gained30d < 0 ? "-" : ""}${num(Math.abs(a.gained30d))}`} />] as [string, React.ReactNode]] : [])]} />}
      <section className="rounded-xl border">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-4">
          <h3 className="text-base">Followers over time</h3>
          {ranges.length > 1 && <Segmented label="Period" className="print:hidden" value={range[0]} onChange={setPicked} options={ranges.map(([l]) => ({ value: l, label: l }))} />}
        </div>
        <GrowthChart rows={lastDays(a.history, range[1]).map((h) => ({ label: day(h.day), value: h.followers }))} />
      </section>
    </div>
  );
}

function Brands({ c, profile, mentions }: { c: ClientCreator; profile: ReturnType<typeof fromRecord> | null; mentions: [string, number][] }) {
  const paid = profile?.recent.filter((p) => p.ad) ?? [];
  if (!c.brands?.length && !paid.length && !mentions.length) return <p className="text-body">No brands or accounts are named in the posts we could read.</p>;
  return (
    <div className="space-y-5">
      {!!c.brands?.length && <Box title="Brands in their ads"><Chips items={c.brands} /></Box>}
      {paid.length > 0 && (
        <Box title="Paid posts" note={`${count(paid.length, "post")} marked or worded as paid`}>
          <ul className="divide-y">
            {paid.map((p) => (
              <li key={p.url} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-small">
                <a href={p.url} target="_blank" rel="noreferrer nofollow" className="focus-ring min-w-0 flex-1 basis-60 truncate rounded font-medium text-primary underline-offset-4 hover:underline">{p.mentions.length ? p.mentions.map((m) => `@${m}`).join(", ") : p.text}</a>
                <span className="text-muted-foreground">{p.when}</span>
                <span className="font-mono">{p.views !== null ? `${num(p.views)} views` : `${num(p.likes)} likes`}</span>
              </li>
            ))}
          </ul>
        </Box>
      )}
      {mentions.length > 0 && <ChartBox title="Accounts they name" note="Posts naming each one. It can be a friend, a credit or a paid post."><Bars name="Posts" rows={named(mentions, "@")} /></ChartBox>}
    </div>
  );
}

/** Chart labels have room for about 12 letters. */
const named = (rows: [string, number][], sign: string) => rows.slice(0, 6).map(([k, n]) => ({ label: k.length > 11 ? `${sign}${k.slice(0, 10)}…` : sign + k, value: n }));
