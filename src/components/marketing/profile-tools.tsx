"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Chip } from "@/components/badges";
import { FollowerSplit } from "@/components/client/profile-drawer";
import { Field } from "@/components/field";
import { Gauge } from "@/components/gauge";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { full, num, pct } from "@/lib/format";
import { parseHandle } from "@/lib/instagram";
import { toolService } from "@/lib/services/public";
import type { SampleProfile } from "@/types";

/** The handle box, loading state and result frame both profile tools share. */
function HandleTool({ action, children }: { action: string; children: (profile: SampleProfile, handle: string) => React.ReactNode }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const lookup = useMutation({ mutationFn: toolService.profile });
  return (
    <div>
      <form
        noValidate className="mx-auto flex max-w-xl items-start gap-3 max-sm:flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          // People type a bare name here, so accept it without the @.
          const handle = parseHandle(text) ?? parseHandle(`@${text.trim()}`);
          if (!handle) return setError("Enter a handle such as @riddhi.drapes, or a profile link.");
          lookup.mutate(handle);
        }}
      >
        <Field id="handle" label="Instagram handle" error={error} className="w-full flex-1 [&>label]:sr-only"><Input id="handle" autoComplete="off" autoCapitalize="none" className="h-12" placeholder="@riddhi.drapes" value={text} aria-invalid={!!error} onChange={(e) => { setText(e.target.value); setError(""); }} /></Field>
        <Button type="submit" size="lg" loading={lookup.isPending} className="max-sm:w-full">{action}</Button>
      </form>
      <div className="mt-8" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {lookup.isPending ? (
            <motion.div key="wait" exit={{ opacity: 0 }} className="grid gap-6 rounded-2xl border p-6 sm:grid-cols-[auto_1fr] sm:p-8" aria-label="Checking the profile"><Skeleton className="size-36 rounded-full" /><div className="space-y-3"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-16 w-full" /></div></motion.div>
          ) : lookup.data ? (
            <motion.div key={lookup.variables} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex items-center gap-4 border-b p-6 sm:px-8"><Avatar name={lookup.data.name} className="size-12 text-base" /><div><p className="text-lg font-semibold tracking-[-0.02em]">@{lookup.variables}</p><p className="text-small text-muted-foreground">{num(lookup.data.followers)} followers, {num(lookup.data.posts)} posts</p></div></div>
              {children(lookup.data, lookup.variables!)}
              <p className="border-t bg-subtle px-6 py-3 text-small text-muted-foreground sm:px-8">Demo result. These numbers are generated, not read from Instagram.</p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}

// Sample averages by audience size, until there is enough real data to compute them.
const AVERAGES: [max: number, label: string, rate: number][] = [[25e3, "under 25K", 5.2], [1e5, "25K to 1L", 4.1], [5e5, "1L to 5L", 3.2], [Infinity, "over 5L", 2.3]];

export function EngagementCalculator() {
  return (
    <HandleTool action="Check engagement">
      {(p) => {
        const likes = Math.round(p.recentPosts.reduce((sum, x) => sum + x.likes, 0) / p.recentPosts.length);
        const comments = Math.round(p.recentPosts.reduce((sum, x) => sum + x.comments, 0) / p.recentPosts.length);
        const [, label, average] = AVERAGES.find(([max]) => p.followers < max)!;
        const top = Math.max(p.engagementRate, average);
        const diff = p.engagementRate - average;
        return (
          <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-2">
            <dl className="grid grid-cols-3 gap-4 md:grid-cols-1 md:gap-5">
              {[["Engagement rate", pct(p.engagementRate)], ["Average likes", full(likes)], ["Average comments", full(comments)]].map(([k, v], i) => <div key={k}><dt className="text-small text-muted-foreground">{k}</dt><dd className={i ? "mt-0.5 font-mono text-lg font-medium" : "mt-0.5 text-2xl font-semibold tracking-[-0.04em] md:text-[44px] md:leading-none"}>{v}</dd></div>)}
            </dl>
            <div>
              <p className="font-medium">{Math.abs(diff) < 0.3 ? "About average" : diff > 0 ? "Better than average" : "Below average"} for accounts with {label} followers</p>
              <dl className="mt-5 space-y-4">
                {([["This profile", p.engagementRate, "bg-primary"], ["Average", average, "bg-[#a4a8b3]"]] as const).map(([k, v, color]) => (
                  <div key={k}><div className="mb-1.5 flex justify-between text-small"><dt>{k}</dt><dd className="font-mono">{pct(v)}</dd></div><motion.div aria-hidden className={`h-2.5 origin-left rounded-r ${color}`} style={{ width: `${(v / top) * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.7, ease, delay: 0.15 }} /></div>
                ))}
              </dl>
              <div className="mt-7 rounded-xl bg-secondary p-5"><p className="text-body">Find creators who beat the average, with their real reel rates.</p><Button asChild size="sm" className="mt-3"><Link href="/signup">Start free trial</Link></Button></div>
            </div>
          </div>
        );
      }}
    </HandleTool>
  );
}

function redFlags(p: SampleProfile): [ok: boolean, text: string][] {
  const reach = p.avgReelViews / p.followers;
  return [
    [reach >= 0.2, `Reels reach ${Math.round(reach * 100)}% of followers${reach >= 0.2 ? ", which is healthy" : ", which is low"}`],
    [p.engagementRate >= 2, `Engagement is ${pct(p.engagementRate)}${p.engagementRate >= 2 ? ", in the normal range" : ", below what this size usually gets"}`],
    [p.followerGrowth30d >= 0, p.followerGrowth30d >= 0 ? `Grew ${pct(p.followerGrowth30d)} in 30 days with no sudden jumps` : `Lost ${pct(-p.followerGrowth30d)} of followers in 30 days`],
  ];
}

export function FakeFollowerCheck() {
  return (
    <HandleTool action="Check followers">
      {(p) => (
        <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-[1fr_1.2fr]">
          <div>
            <div className="flex flex-wrap justify-center gap-6"><Gauge value={Math.round(p.fakeFollowerPct)} suffix="%" label="Fake or inactive" tone={p.fakeFollowerPct > 20 ? "bad" : p.fakeFollowerPct > 12 ? "warn" : "good"} /><Gauge value={p.qualityScore} /></div>
            <div className="mt-6"><FollowerSplit fake={p.fakeFollowerPct} /></div>
          </div>
          <div>
            <h3 className="text-lg">What we found</h3>
            <ul className="mt-4 space-y-3">{redFlags(p).map(([ok, text]) => <li key={text} className="flex gap-3"><span className="sr-only">{ok ? "Good:" : "Warning:"}</span>{ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" /> : <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />} {text}</li>)}</ul>
            <div className="relative mt-3">
              {/* Filler lines. The full report is not in the page. */}
              <ul aria-hidden className="space-y-3 blur-[5px] select-none">{["Where the followers come from, by city", "Posts with an unusual number of likes", "Comments that repeat across accounts", "Follower quality over the last year"].map((t) => <li key={t} className="flex gap-3"><CircleCheck className="mt-0.5 size-5 shrink-0 text-[#a4a8b3]" /> {t}</li>)}</ul>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card/50"><Chip tone="accent">4 more checks</Chip><Button asChild><Link href="/signup">Sign up to see full report</Link></Button></div>
            </div>
          </div>
        </div>
      )}
    </HandleTool>
  );
}
