"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, Flag, UserCheck } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { CreatorReport, Pair, ScoreCard, SharedAudience } from "@/components/client/report";
import { Chip, Joined, LastVerified, QualityBadge, Rising } from "@/components/badges";
import { Columns, Trend } from "@/components/charts";
import { useSession } from "@/components/app-provider";
import { OfferButton } from "@/components/client/offer";
import { WriteToCreator } from "@/components/client/outreach";
import { Contact, UnlockButton } from "@/components/client/unlock";
import { Field } from "@/components/field";
import { Gauge } from "@/components/gauge";
import { LiveHandle } from "@/components/live-handle";
import { ProfilePicture } from "@/components/marketing/profile-parts";
import { Loaded } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { day, inr, isEstimate, num, pct, rate } from "@/lib/format";
import { costPerThousand } from "@/lib/plan";
import { DEMO_CLIENT_ID } from "@/lib/store";
import { growthSeries } from "@/lib/instagram";
import { PLATFORMS } from "@/lib/social";
import { creatorService } from "@/lib/services/creators";
import { cn } from "@/lib/utils";
import type { Benchmark, ClientCreator } from "@/types";

type Metric = "views" | "likes" | "comments";

export function ProfileDrawer({ id, onOpen, onClose, onUnlock, busy, listMenu }: {
  id: string;
  onOpen: (id: string) => void;
  onClose: () => void;
  onUnlock: (id: string) => void;
  busy: boolean;
  listMenu: (creator: ClientCreator) => React.ReactNode;
}) {
  const company = useSession()?.data.clients.find((c) => c.id === DEMO_CLIENT_ID)?.company ?? "our company";
  const query = useQuery({ queryKey: ["creator", id], queryFn: () => creatorService.get(id) });
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full! gap-0 sm:max-w-[min(960px,94vw)]!">
        <SheetTitle className="sr-only">{query.data?.creator.name ?? "Creator profile"}</SheetTitle>
        <SheetDescription className="sr-only">Stats, rates and contact details</SheetDescription>
        <div className="@container flex-1 overflow-y-auto overscroll-contain" key={id}>
          <Loaded query={query} skeleton={<DrawerSkeleton />}>
            {({ creator, page, benchmark, similar, reported }) => (
              <div className="space-y-5 p-5 sm:p-7">
                <header className="flex flex-wrap items-start gap-x-5 gap-y-4 pr-12">
                  <ProfilePicture src={creator.avatar} name={creator.name} />
                  <div className="min-w-0 flex-1 basis-52">
                    <h2 className="flex flex-wrap items-center gap-2 text-xl">{creator.name} {creator.isRising && <Rising />}{creator.joined && <Joined />}</h2>
                    <p className="text-body">{creator.unlocked ? <LiveHandle creator={creator} base="/app/lookup" /> : creator.handle}</p>
                    <p className="text-small text-muted-foreground">{[creator.platform === "youtube" && "YouTube", creator.category, creator.city && `${creator.city}${creator.tier ? ` (${creator.tier})` : ""}`].filter(Boolean).join(", ")}. {creator.languages.join(", ")}</p>
                    {page?.bio && <p className="mt-3 max-w-2xl whitespace-pre-line break-words">{page.bio}</p>}
                    {creator.unlocked && creator.statsAt && <p className="mt-3"><a href={(creator.platform === "youtube" ? PLATFORMS.youtube : PLATFORMS.instagram).url + creator.handle.replace(/^@/, "")} target="_blank" rel="noreferrer" className="focus-ring inline-flex items-center gap-1.5 rounded text-small font-medium text-primary underline-offset-4 hover:underline">Open on {creator.platform === "youtube" ? "YouTube" : "Instagram"} <ExternalLink className="size-4" /></a></p>}
                  </div>
                </header>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
                  <Contact creator={creator} />
                  <div className="flex flex-wrap items-center gap-2">
                    <OfferButton creator={creator} />
                    {creator.unlocked ? <WriteToCreator creator={creator} company={company} /> : <UnlockButton size="default" busy={busy} onClick={() => onUnlock(creator.id)} />}
                    {listMenu(creator)}
                  </div>
                  {creator.notes && <p className="w-full border-t pt-4 text-small text-body"><span className="font-medium text-foreground">Analyst note:</span> {creator.notes}</p>}
                </div>

                <Content creator={creator} />

                <ScoreCard creator={creator} />

                <section className={cn("grid gap-5 rounded-xl border p-5", !creator.statsAt && "sm:grid-cols-[auto_1fr] sm:items-center")}>
                  {!creator.statsAt && <div className="flex justify-center">{creator.qualityScore === null ? <QualityBadge score={null} /> : <Gauge value={creator.qualityScore} />}</div>}
                  <div className="space-y-4">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                      {[["Followers", num(creator.followers)], ...(creator.medianViews ? [["Usual views", num(creator.medianViews)]] : []), [creator.platform === "youtube" ? "Avg video views" : "Avg reel views", num(creator.avgReelViews)], ["Engagement", pct(creator.engagementRate)], ["Posts", num(creator.posts)], ...(creator.followerGrowth30d === null ? [] : [["30-day growth", `${creator.followerGrowth30d > 0 ? "+" : ""}${pct(creator.followerGrowth30d)}`]])].map(([k, v]) => (
                        <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>
                      ))}
                    </dl>
                    {creator.usual && (
                      <div className="grid gap-x-8 gap-y-5 border-t pt-4 @2xl:grid-cols-2">
                        {creator.medianViews != null && <div><h4 className="mb-2 font-medium">Views on one reel</h4><Pair format={num} rows={[["This creator", creator.medianViews], ["Same size", creator.usual.views]]} /></div>}
                        {creator.engagementRate !== null && <div><h4 className="mb-2 font-medium">Engagement</h4><Pair format={pct} rows={[["This creator", creator.engagementRate], ["Same size", creator.usual.engagement]]} /></div>}
                      </div>
                    )}
                    {creator.fakeFollowerPct !== null && <FollowerSplit fake={creator.fakeFollowerPct} />}
                  </div>
                </section>

                <section className="rounded-xl border">
                  <h3 className="flex flex-wrap items-center gap-2 px-5 pt-5 text-base">Rates {creator.priceConfirmed && <Chip tone="good" icon={Check}>Confirmed by the creator</Chip>}</h3>
                  <dl className="grid grid-cols-3 gap-px border-b px-5 py-4">
                    {[[creator.platform === "youtube" ? "One video" : "One reel", rate(creator)], ...(creator.platform === "youtube" ? [] : [["One story", rate(creator, "story")]]), ["Per 1,000 views", costPerThousand(creator) === null ? "N/A" : inr(costPerThousand(creator)!)]].map(([k, v]) => (
                      <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono text-[15px] font-medium sm:text-lg">{v}</dd></div>
                    ))}
                  </dl>
                  {benchmark ? <RateBenchmark rate={creator.ratePerReel} benchmark={benchmark} /> : <p className="p-5 text-small text-muted-foreground">{isEstimate(creator) ? "An estimate from typical market rates for this follower count. Ask the creator for their price." : creator.ratePerReel ? `Not enough ${creator.category.toLowerCase()} creators yet for a fair comparison.` : "We don't have this creator's rates yet."}</p>}
                </section>

                <SharedAudience creator={creator} />

                <CreatorReport creator={creator} />

                {!creator.statsAt && <section className="rounded-xl border">
                  <h3 className="p-5 pb-3 text-base">Followers, last 30 days</h3>
                  {creator.followerGrowth30d === null ? <p className="px-5 pb-5 text-small text-muted-foreground">No follower history for this creator yet.</p> : (
                    <Trend name="Followers" format={num} height={170} rows={growthSeries({ ...creator, followerGrowth30d: creator.followerGrowth30d }).map((p) => ({ label: p.day === 0 ? "Today" : `${p.day} days ago`, value: p.followers }))} />
                  )}
                </section>}

                {!page && <RecentPosts creator={creator} />}

                {similar.length > 0 && (
                  <section className="rounded-xl border p-5">
                    <h3 className="text-base">Similar creators</h3>
                    <ul className="-mx-2 mt-2">
                      {similar.map((c) => (
                        <li key={c.id}>
                          <button onClick={() => onOpen(c.id)} className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-subtle">
                            <Avatar name={c.name} src={c.avatar} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.name}</span><span className="block text-small text-muted-foreground">{num(c.followers)} followers{c.city && `, ${c.city}`}</span></span>
                            <span className="font-mono text-small">{rate(c)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <footer className="space-y-3 border-t pt-5">
                  <p className="flex items-center gap-2 text-small text-body"><UserCheck className="size-4 text-primary" /> {creator.statsAt ? `Numbers read from ${creator.platform === "youtube" ? "YouTube" : "Instagram"} on ${day(creator.statsAt)}. Added by ${creator.verifiedBy}.` : `Verified by ${creator.verifiedBy} on ${day(creator.lastVerifiedAt)}, then checked by an admin.`}</p>
                  {!creator.statsAt && <p><LastVerified at={creator.lastVerifiedAt} /></p>}
                  <ReportData creatorId={creator.id} reported={reported} />
                </footer>
              </div>
            )}
          </Loaded>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function FollowerSplit({ fake }: { fake: number }) {
  const inactive = +(fake * 0.35).toFixed(1);
  const parts = [["Real", 100 - fake, "bg-primary"], ["Suspicious", +(fake - inactive).toFixed(1), "bg-[#d4382a]"], ["Inactive", inactive, "bg-[#a4a8b3]"]] as const;
  return (
    <div>
      <p className="text-small font-medium">{pct(fake)} of followers look fake or inactive</p>
      <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>{parts.map(([k, v, color]) => <span key={k} className={color} style={{ width: `${v}%` }} />)}</div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {parts.map(([k, v, color]) => <li key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", color)} /> {k} <span className="font-mono text-foreground">{pct(v)}</span></li>)}
      </ul>
    </div>
  );
}

export function RateBenchmark({ rate, benchmark }: { rate: number; benchmark: Benchmark }) {
  const { diffPct, average, label, sample } = benchmark;
  return (
    <div className="p-5">
      <p className="text-small text-body">
        <span className="font-medium text-foreground">{diffPct === 0 ? "Right at" : `${Math.abs(diffPct)}% ${diffPct < 0 ? "below" : "above"}`} the average rate</span> for {label}.
      </p>
      <div className="mt-3"><Pair format={inr} rows={[["This creator", rate], ["Average", average]]} /></div>
      <p className="mt-3 text-xs text-muted-foreground">Based on {sample} creators in this database.</p>
    </div>
  );
}

const CONTENT: Record<string, string> = { reels: "Reels", static: "Photos", carousels: "Carousels", long_video: "Long videos", stories: "Stories" };

/** What they post and who they have worked with. Shows nothing for a creator we know neither about. */
function Content({ creator: c }: { creator: ClientCreator }) {
  const ads = c.adViews && c.normalViews ? Math.round((c.adViews / c.normalViews) * 100) : null;
  if (!c.summary && !c.brands?.length && ads === null) return null;
  return (
    <section className="space-y-4 rounded-xl border p-5">
      {c.summary && <div><h3 className="text-base">What they post</h3><p className="mt-1 text-body">{c.summary}</p>{!!c.contentTypes?.length && <p className="mt-1 text-small text-muted-foreground">{c.contentTypes.map((t) => CONTENT[t] ?? t).join(", ")}</p>}</div>}
      {!!c.brands?.length && <div><h3 className="text-base">Brands in their recent ads</h3><div className="mt-2 flex flex-wrap gap-1.5">{c.brands.map((b) => <Chip key={b}>{b}</Chip>)}</div></div>}
      {ads !== null && (
        <div>
          <h3 className="text-base">Do their ads get watched?</h3>
          <div className="mt-3"><Pair format={num} rows={[["Views on ads", c.adViews!], ["Other videos", c.normalViews!]]} /></div>
          <p className="mt-2 text-small text-body">{ads >= 80 ? "Their followers watch ads about as much as anything else." : "Their followers watch ads less, so plan for fewer views."}</p>
        </div>
      )}
    </section>
  );
}

function RecentPosts({ creator }: { creator: ClientCreator }) {
  const [metric, setMetric] = useState<Metric>("views");
  if (!creator.recentPosts.length) return null;
  return (
    <section className="rounded-xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
        <h3 className="text-base">Recent posts</h3>
        <Segmented label="Measure" value={metric} onChange={setMetric} options={[{ value: "views", label: "Views" }, { value: "likes", label: "Likes" }, { value: "comments", label: "Comments" }]} />
      </div>
      <Columns name={metric} format={num} height={170} rows={creator.recentPosts.map((p) => ({ label: p.label.replace(" weeks ago", "w ago"), value: p[metric] }))} />
      {creator.recentPosts.some((p) => p.url) && <p className="flex flex-wrap gap-x-4 gap-y-1 px-5 pb-5 text-small"><span className="text-muted-foreground">Watch:</span>{creator.recentPosts.flatMap((p) => (p.url ? <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">{p.label}</a> : []))}</p>}
    </section>
  );
}

function ReportData({ creatorId, reported }: { creatorId: string; reported: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const report = useAction(creatorService.report, () => ({ title: "Report sent", description: "An analyst will check this record again." }));
  if (reported) return <Chip tone="warn" icon={Flag}>Reported. An analyst is checking this record.</Chip>;
  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Flag /> Report incorrect data</Button>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) report.run([creatorId, reason.trim()]); }}>
      <Field id="report" label="What is wrong?"><Textarea id="report" autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="The phone number doesn't connect" /></Field>
      <div className="flex gap-2"><Button size="sm" type="submit" loading={report.busy} disabled={!reason.trim()}>Send report</Button><Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
}

function DrawerSkeleton() {
  return (
    <div className="space-y-5 p-5 sm:p-7" aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-4"><Skeleton className="size-14 rounded-full" /><div className="space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-56" /></div></div>
      <Skeleton className="h-24 rounded-xl" /><Skeleton className="h-44 rounded-xl" /><Skeleton className="h-56 rounded-xl" />
    </div>
  );
}
