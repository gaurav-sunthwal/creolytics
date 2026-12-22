"use client";

import { useEffect, useState } from "react";
import { Eye, FileDown, Heart, MessageCircle, Repeat2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Columns, Trend } from "@/components/charts";
import { RemoteImage } from "@/components/remote-image";
import { Segmented } from "@/components/segmented";
import { ShowMore } from "@/components/show-more";
import { Button } from "@/components/ui/button";
import { num } from "@/lib/format";
import type { Platform, SocialPost } from "@/lib/social";
import { cn } from "@/lib/utils";

export function ProfilePicture({ src, name }: { src?: string | null; name: string }) {
  return <div className="relative size-20 shrink-0 overflow-hidden rounded-full sm:size-28"><RemoteImage src={src} sizes="112px" fallback={<Avatar name={name} className="size-full text-3xl" />} /></div>;
}

export const SavePdf = () => <Button variant="outline" onClick={() => print()}><FileDown /> Save as PDF</Button>;

/** One section of a profile page. */
export function Part({ id, title, note, className, children }: { id: string; title: string; note?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-32 border-t py-10 first:border-0 first:pt-0 @4xl:scroll-mt-24 @4xl:py-12", className)}>
      <h2 className="text-xl in-[.marketing]:text-[32px] in-[.marketing]:leading-tight">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-body">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Links to each section, marking the one on screen. */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0].id);
  useEffect(() => {
    const first = document.getElementById(items[0].id);
    const seen = new IntersectionObserver((entries) => {
      // Back above the first section, nothing is on the reading line, so mark the first one.
      if (first && first.getBoundingClientRect().top > innerHeight * 0.35) return setActive(items[0].id);
      entries.forEach((e) => e.isIntersecting && setActive(e.target.id));
    }, { rootMargin: "-25% 0px -65% 0px" });
    items.forEach((i) => { const el = document.getElementById(i.id); if (el) seen.observe(el); });
    return () => seen.disconnect();
  }, [items]);
  return (
    <nav aria-label="Profile sections" className="no-scrollbar sticky top-14 z-10 -mx-4 overflow-x-auto border-b bg-background px-4 in-[.marketing]:top-[68px] sm:-mx-6 sm:px-6 @4xl:top-24! @4xl:m-0 @4xl:self-start @4xl:border-0 @4xl:p-0 print:hidden">
      <ul className="flex gap-1 py-2 @4xl:flex-col @4xl:py-0">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} aria-current={active === i.id ? "true" : undefined} className={cn("focus-ring touch-target flex h-10 items-center justify-between gap-3 rounded-lg px-3 whitespace-nowrap text-body transition-colors hover:text-foreground", active === i.id && "bg-muted font-medium text-foreground")}>
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export const GrowthChart = ({ rows }: { rows: { label: string; value: number }[] }) => <Trend name="Followers" format={fine} height={240} rows={rows} />;

/** Enough digits that small changes in a big account don't all read the same: 2.641Cr. */
const fine = (n: number) => new Intl.NumberFormat("en-IN", { notation: "compact", maximumSignificantDigits: 4 }).format(n);

const METRICS = [["views", "Views", Eye], ["likes", "Likes", Heart], ["comments", "Comments", MessageCircle], ["shares", "Reposts", Repeat2]] as const;
type Metric = (typeof METRICS)[number][0];

/** `usual` is the views a creator this size normally gets. */
export function PostChart({ posts, usual }: { posts: SocialPost[]; usual?: number }) {
  const available = METRICS.filter(([m]) => posts.filter((p) => p[m] !== null).length > 1);
  const [metric, setMetric] = useState<Metric>(available.find(([m]) => m === "likes")?.[0] ?? available[0]?.[0]);
  if (!available.length) return <p className="text-body">This page doesn&apos;t show enough numbers for a chart.</p>;
  const rows = posts.flatMap((p) => (p[metric] === null ? [] : [{ label: p.when, value: p[metric] }])).reverse();
  return (
    <div className="rounded-xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="font-medium">{METRICS.find(([m]) => m === metric)![1]} per post, oldest first</p>
        {available.length > 1 && <Segmented label="Measure" className="max-sm:*:px-2" value={metric} onChange={setMetric} options={available.map(([value, label]) => ({ value, label }))} />}
      </div>
      <Columns name={metric} format={num} height={240} rows={rows} line={metric === "views" ? usual : undefined} />
      {metric === "views" && usual !== undefined && <p className="px-5 pb-5 text-small text-muted-foreground">The dashed line is usual for this follower count: {num(usual)} views.</p>}
    </div>
  );
}

const ORDERS = [["newest", "Newest"], ["views", "Most viewed"], ["likes", "Most liked"], ["ad", "Paid posts"]] as const;

export function PostGrid({ posts, platform }: { posts: SocialPost[]; platform: Platform }) {
  // X and LinkedIn are mostly words, so their posts read as a feed.
  const feed = platform === "x" || platform === "linkedin";
  const [order, setOrder] = useState<(typeof ORDERS)[number][0]>("newest");
  const [limit, setLimit] = useState(12);
  const orders = ORDERS.filter(([o]) => o === "newest" || posts.some((p) => (o === "ad" ? p.ad : p[o] !== null)));
  const list = order === "newest" ? posts : order === "ad" ? posts.filter((p) => p.ad) : [...posts].sort((a, b) => (b[order] ?? -1) - (a[order] ?? -1));
  return (
    <>
      {orders.length > 1 && <Segmented label="Sort posts" value={order} onChange={setOrder} className="mb-5 max-sm:*:px-2 print:hidden" options={orders.map(([value, label]) => ({ value, label }))} />}
      <ul className={cn("grid gap-x-4 gap-y-7", feed ? "@2xl:grid-cols-2" : platform === "youtube" ? "@lg:grid-cols-2 @5xl:grid-cols-3" : "grid-cols-2 @xl:grid-cols-3 @5xl:grid-cols-4")}>
        {list.slice(0, limit).map((p) => {
          const stats = METRICS.filter(([m]) => p[m] !== null);
          return (
            <li key={p.url} className={cn("min-w-0 break-inside-avoid", feed && "border-t pt-4")}>
              <a href={p.url} target="_blank" rel="noreferrer nofollow" className="focus-ring group block rounded-xl">
                {(p.thumb || !feed) && (
                  <span className={cn("relative mb-3 block overflow-hidden rounded-xl bg-muted", platform === "instagram" ? "aspect-[4/5]" : "aspect-video")}>
                    <RemoteImage src={p.thumb} sizes="(min-width: 1280px) 300px, 50vw" fallback={<span className="flex h-full items-center justify-center p-4 text-small text-muted-foreground">No picture</span>} />
                    {(platform === "instagram" || p.pinned) && <span className="absolute top-2 left-2 rounded-md bg-dark/80 px-2 py-1 text-xs leading-none font-medium text-white">{p.pinned ? `Pinned ${p.kind.toLowerCase()}` : p.kind}</span>}
                  </span>
                )}
                <span className={cn("text-[15px] leading-snug underline-offset-4 group-hover:underline", p.thumb || !feed ? "line-clamp-2" : "line-clamp-5 text-lg")}>{p.text || `${p.kind} without a caption`}</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-small text-muted-foreground">
                <span>{p.when}</span>
                {stats.map(([m, label, Icon]) => <span key={m} className="inline-flex items-center gap-1 tabular-nums"><Icon className="size-3.5" strokeWidth={1.75} aria-hidden /><span className="sr-only">{label}: </span>{num(p[m])}</span>)}
              </p>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 print:hidden"><ShowMore shown={limit} total={list.length} onMore={() => setLimit(limit + 12)} /></div>
    </>
  );
}
