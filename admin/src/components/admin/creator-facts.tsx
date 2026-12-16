"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Chip } from "@/components/badges";
import { adminService } from "@/lib/services/admin";
import { ago, day, full, num, pct, rate } from "@/lib/format";
import type { Creator } from "@/types";
import type { CollectionSettings, Entry } from "@/types/portal";

/** Everything but the basics is missing on the in-browser demo data. */
export type AnyCreator = Creator & Partial<Entry>;

export const platformName = (p = "instagram") => (p === "youtube" ? "YouTube" : "Instagram");
const IDLE_DAYS = 30;
export const isIdle = (c: AnyCreator) => !!c.metrics?.lastPostedAt && Date.now() - Date.parse(c.metrics.lastPostedAt) > IDLE_DAYS * 86_400_000;

/** The fixed category list from Settings. */
export function useCategories(): string[] {
  const { data } = useQuery({ queryKey: ["settings"], queryFn: adminService.settings });
  return (data as Partial<CollectionSettings> | undefined)?.categories ?? [];
}

export function CategorySelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  const list = useCategories();
  return (
    <select id={id} className="focus-ring h-11 w-full rounded-lg border border-input bg-card px-3" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a category</option>
      {/* An older record can hold a category that is no longer on the list. */}
      {[...new Set([value, ...list])].filter(Boolean).map((c) => <option key={c}>{c}</option>)}
    </select>
  );
}

/** Everything fetched about a creator, for the admin only. */
export function CreatorFacts({ c }: { c: AnyCreator }) {
  const m = c.metrics;
  const views = (n: number | null | undefined) => (m && !m.enough ? "Not enough recent posts" : num(n ?? null));
  const rows: [string, React.ReactNode][] = [
    ["Platform", platformName(c.platform)], ["Category", c.category ? [c.category, c.secondaryCategory].filter(Boolean).join(", ") : "Not set"], ["Topic", c.subNiche],
    ["Location", [c.city, c.state].filter(Boolean).join(", ")], ["Languages", c.languages.join(", ")],
    [c.platform === "youtube" ? "Subscribers" : "Followers", num(c.followers)], ["Posts", full(c.posts)],
    ["Median views", m ? views(m.medianViews) : num(c.avgReelViews)], ["Average views", views(m ? m.averageViews : c.avgReelViews)], ["Engagement", pct(c.engagementRate)], ["Score", c.qualityScore === null ? "Not scored" : `${c.qualityScore} out of 100`],
    ...(m ? [["Last post", m.lastPostedAt ? day(m.lastPostedAt) : ""], ["Posts a week", m.postsPerWeek], ["Based on", `${m.postsUsed} recent videos`]] as [string, React.ReactNode][] : []),
    ["Per reel", rate(c)], ["Numbers from", c.statsAt ? ago(c.statsAt) : ""],
    ...(c.ai ? [["AI suggests", c.ai.category ? `${c.ai.category} (${Math.round(c.ai.confidence * 100)}% sure)` : "No category"]] as [string, React.ReactNode][] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {c.profileUrl && <a href={c.profileUrl} target="_blank" rel="noreferrer" className="focus-ring mr-auto inline-flex items-center gap-1.5 rounded font-medium text-primary underline-offset-4 hover:underline">Open profile <ExternalLink className="size-4" /></a>}
        {isIdle(c) && <Chip tone="warn">No post in {IDLE_DAYS} days</Chip>}
        {c.statsUnavailable && <Chip tone="warn">Last update failed</Chip>}
      </div>
      {c.summary && <p className="text-body">{c.summary}</p>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-subtle p-4 sm:grid-cols-3">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 text-sm">{v || "Not known"}</dd></div>)}</dl>
      {m?.report?.checks?.some((x) => x.ok === false) && (
        <div className="rounded-lg border p-4">
          <p className="font-medium">Audience warnings</p>
          <ul className="mt-1.5 space-y-1 text-small text-body">{m.report.checks.filter((x) => x.ok === false).map((x) => <li key={x.label}>{x.text}</li>)}</ul>
        </div>
      )}
      {!!m?.outliers.length && (
        <div className="rounded-lg border p-4">
          <p className="font-medium">Viral outliers</p>
          <p className="text-small text-muted-foreground">More than 3 times the median, so they pull the average up.</p>
          <ul className="mt-2 space-y-1 text-small">{m.outliers.map((o) => <li key={o.at + o.url}><a href={o.url} target="_blank" rel="noreferrer" className="focus-ring rounded text-primary underline-offset-4 hover:underline">{num(o.views)} views, {day(o.at)}</a></li>)}</ul>
        </div>
      )}
    </div>
  );
}
