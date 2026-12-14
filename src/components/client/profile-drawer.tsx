"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flag, UserCheck } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Chip, LastVerified, QualityBadge, Rising } from "@/components/badges";
import { Columns, Trend } from "@/components/charts";
import { Contact, UnlockButton } from "@/components/client/unlock";
import { Field } from "@/components/field";
import { Gauge } from "@/components/gauge";
import { LiveHandle } from "@/components/live-handle";
import { Loaded } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { day, inr, num, pct } from "@/lib/format";
import { growthSeries } from "@/lib/instagram";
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
  const query = useQuery({ queryKey: ["creator", id], queryFn: () => creatorService.get(id) });
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full! gap-0 sm:max-w-[640px]!">
        <SheetTitle className="sr-only">{query.data?.creator.name ?? "Creator profile"}</SheetTitle>
        <SheetDescription className="sr-only">Stats, rates and contact details</SheetDescription>
        <div className="flex-1 overflow-y-auto overscroll-contain" key={id}>
          <Loaded query={query} skeleton={<DrawerSkeleton />}>
            {({ creator, benchmark, similar, reported }) => (
              <div className="space-y-5 p-5 sm:p-7">
                <header className="flex items-center gap-4 pr-12">
                  <Avatar name={creator.name} className="size-14 text-lg" />
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-2 text-xl">{creator.name} {creator.isRising && <Rising />}</h2>
                    <p className="text-body">{creator.unlocked ? <LiveHandle creator={creator} base="/app/lookup" /> : creator.handle}</p>
                    <p className="text-small text-muted-foreground">{creator.category}, {creator.city} ({creator.tier}). {creator.languages.join(", ")}</p>
                  </div>
                </header>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
                  <Contact creator={creator} />
                  <div className="flex items-center gap-2">
                    {!creator.unlocked && <UnlockButton size="default" busy={busy} onClick={() => onUnlock(creator.id)} />}
                    {listMenu(creator)}
                  </div>
                  {creator.notes && <p className="w-full border-t pt-4 text-small text-body"><span className="font-medium text-foreground">Analyst note:</span> {creator.notes}</p>}
                </div>

                <section className="grid gap-5 rounded-xl border p-5 sm:grid-cols-[auto_1fr] sm:items-center">
                  <div className="flex justify-center">{creator.qualityScore === null ? <QualityBadge score={null} /> : <Gauge value={creator.qualityScore} />}</div>
                  <div className="space-y-4">
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                      {[["Followers", num(creator.followers)], ["Avg reel views", num(creator.avgReelViews)], ["Engagement", pct(creator.engagementRate)], ["Posts", num(creator.posts)], ["30-day growth", `${(creator.followerGrowth30d ?? 0) > 0 ? "+" : ""}${pct(creator.followerGrowth30d)}`]].map(([k, v]) => (
                        <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>
                      ))}
                    </dl>
                    {creator.fakeFollowerPct === null ? <p className="text-small text-muted-foreground">Fake followers not checked yet.</p> : <FollowerSplit fake={creator.fakeFollowerPct} />}
                  </div>
                </section>

                <section className="rounded-xl border">
                  <h3 className="px-5 pt-5 text-base">Rates</h3>
                  <dl className="grid grid-cols-3 gap-px border-b px-5 py-4">
                    {[["One reel", inr(creator.ratePerReel)], ["One story", creator.ratePerStory ? inr(creator.ratePerStory) : "Not shared"], ["Reel and story", creator.ratePerStory ? inr(creator.ratePerReel + creator.ratePerStory) : "Not shared"]].map(([k, v]) => (
                      <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono text-[15px] font-medium sm:text-lg">{v}</dd></div>
                    ))}
                  </dl>
                  {benchmark ? <RateBenchmark rate={creator.ratePerReel} benchmark={benchmark} /> : <p className="p-5 text-small text-muted-foreground">Not enough {creator.category.toLowerCase()} creators yet for a fair comparison.</p>}
                </section>

                <section className="rounded-xl border">
                  <h3 className="p-5 pb-3 text-base">Followers, last 30 days</h3>
                  {creator.followerGrowth30d === null ? <p className="px-5 pb-5 text-small text-muted-foreground">No follower history for this creator yet.</p> : (
                    <Trend name="Followers" format={num} height={170} rows={growthSeries({ ...creator, followerGrowth30d: creator.followerGrowth30d }).map((p) => ({ label: p.day === 0 ? "Today" : `${p.day} days ago`, value: p.followers }))} />
                  )}
                </section>

                <RecentPosts creator={creator} />

                {similar.length > 0 && (
                  <section className="rounded-xl border p-5">
                    <h3 className="text-base">Similar creators</h3>
                    <ul className="-mx-2 mt-2">
                      {similar.map((c) => (
                        <li key={c.id}>
                          <button onClick={() => onOpen(c.id)} className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-subtle">
                            <Avatar name={c.name} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.name}</span><span className="block text-small text-muted-foreground">{num(c.followers)} followers, {c.city}</span></span>
                            <span className="font-mono text-small">{inr(c.ratePerReel)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <footer className="space-y-3 border-t pt-5">
                  <p className="flex items-center gap-2 text-small text-body"><UserCheck className="size-4 text-primary" /> Verified by {creator.verifiedBy} on {day(creator.lastVerifiedAt)}, then checked by an admin.</p>
                  <LastVerified at={creator.lastVerifiedAt} />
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
  const max = Math.max(rate, average);
  return (
    <div className="p-5">
      <p className="text-small text-body">
        <span className="font-medium text-foreground">{diffPct === 0 ? "Right at" : `${Math.abs(diffPct)}% ${diffPct < 0 ? "below" : "above"}`} the average rate</span> for {label}.
      </p>
      <dl className="mt-3 space-y-2">
        {([["This creator", rate, "bg-primary"], ["Average", average, "bg-[#a4a8b3]"]] as const).map(([k, v, color]) => (
          <div key={k} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-small">
            <dt className="text-muted-foreground">{k}</dt>
            <dd aria-hidden className="h-2"><span className={cn("block h-full rounded-r", color)} style={{ width: `${(v / max) * 100}%` }} /></dd>
            <dd className="min-w-16 text-right font-mono">{inr(v)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">Based on {sample} creators in this database.</p>
    </div>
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
