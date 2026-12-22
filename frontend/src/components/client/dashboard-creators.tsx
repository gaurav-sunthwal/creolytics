"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowDown, ArrowUp, ArrowUpDown, Bookmark, ChevronLeft, ChevronRight, Clock3, Search, TrendingUp } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ease, useStill } from "@/components/motion";
import { Empty } from "@/components/page";
import { Button } from "@/components/ui/button";
import { ViewTrend } from "@/components/view-trend";
import { dashboardMetrics, nextSort, sortCreators, type DashboardSort, type Metric } from "@/lib/dashboard";
import { full, inr, isEstimate, num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClientCreator } from "@/types";
import { UnlockButton } from "./unlock";
import type { useCreatorActions } from "./use-creator-actions";
import styles from "./dashboard.module.css";

const feeds = [
  { id: "fresh", title: "New this week", icon: Clock3 },
  { id: "rising", title: "Rising creators", icon: TrendingUp },
] as const;
type Feed = typeof feeds[number]["id"];
const pageSize = 5;

type Actions = ReturnType<typeof useCreatorActions>;

function FeedTabs({ feed, select }: { feed: Feed; select: (feed: Feed) => void }) {
  const still = useStill();
  return (
    <div role="group" aria-label="Creator lists" className="flex gap-4 @sm:gap-7">
      {feeds.map(({ id, title, icon: Icon }) => (
        <button type="button" key={id} onClick={() => select(id)} aria-pressed={feed === id} className="focus-ring">
          <Icon size={18} strokeWidth={1.75} aria-hidden />
          {title}
          {feed === id && <motion.span layoutId="dashboard-feed" className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-primary" transition={{ duration: still ? 0 : .38, ease }} />}
        </button>
      ))}
    </div>
  );
}

export function DashboardCreators({ fresh, rising, actions }: Record<Feed, ClientCreator[]> & { actions: Actions }) {
  const [feed, setFeed] = useState<Feed>(fresh.length || !rising.length ? "fresh" : "rising");
  const [sort, setSort] = useState<DashboardSort>();
  const [page, setPage] = useState(0);
  const creators = feed === "fresh" ? fresh : rising;
  const sorted = useMemo(() => sortCreators(creators, sort), [creators, sort]);
  const last = Math.max(0, Math.ceil(sorted.length / pageSize) - 1);
  const current = Math.min(page, last);
  const start = current * pageSize;
  const rows = sorted.slice(start, start + pageSize);
  const showTrends = rows.some(c => c.recentPosts.length >= 2);
  const comparison = feed === "rising" ? "followerGrowth30d" : "engagementRate";
  const browse = (
    <Link href={feed === "rising" ? "/app/discover?q=rising" : "/app/discover?sort=newest"}
      className="focus-ring touch-target inline-flex items-center rounded text-small font-medium text-primary underline-offset-4 hover:underline">
      Browse all creators
    </Link>
  );

  function changeSort(value?: DashboardSort) {
    setSort(value);
    setPage(0);
  }

  const header = (metric: Metric) => {
    const active = sort?.metric === metric;
    const Icon = !active ? ArrowUpDown : sort.ascending ? ArrowUp : ArrowDown;
    return (
      <th scope="col" aria-sort={!active ? undefined : sort.ascending ? "ascending" : "descending"}>
        <button className="focus-ring inline-flex min-h-11 items-center gap-1 rounded hover:text-primary"
          onClick={() => changeSort(nextSort(sort, metric))}>
          {dashboardMetrics[metric]} <Icon size={13} aria-hidden className={active ? "text-primary" : "opacity-60"} />
        </button>
      </th>
    );
  };

  return (
    <section aria-label="Creator discovery" className="min-w-0 overflow-hidden rounded-2xl border bg-card">
      <div className={styles.tabs}>
        <FeedTabs feed={feed} select={id => {
          if (id === feed) return;
          setFeed(id);
          changeSort();
        }} />
        <div className="@max-2xl:hidden">{browse}</div>
        {creators.length > 1 && (
          <label className={cn("relative grid size-11 place-items-center rounded-full text-primary focus-within:ring-2 @2xl:hidden", sort && "bg-secondary")}>
            <ArrowUpDown size={17} aria-hidden />
            <select className="absolute inset-0 size-full opacity-0" aria-label="Sort creators"
              value={sort ? `${sort.metric}-${sort.ascending}` : ""}
              onChange={e => {
                const [metric, direction] = e.target.value.split("-");
                changeSort(metric ? { metric: metric as Metric, ascending: direction === "true" } : undefined);
              }}>
              <option value="">Default order</option>
              {(["followers", "avgReelViews", comparison, "ratePerReel"] as const).map(metric => (
                <optgroup key={metric} label={dashboardMetrics[metric]}>
                  <option value={`${metric}-false`}>High to low</option>
                  <option value={`${metric}-true`}>Low to high</option>
                </optgroup>
              ))}
            </select>
          </label>
        )}
      </div>
      {!creators.length ? (
        <div className="border-t">
          <Empty icon={feed === "rising" ? TrendingUp : Search} title={feed === "rising" ? "No rising creators yet" : "No new creators this week"}
            action={<Button asChild variant="outline"><Link href="/app/discover">Find creators</Link></Button>}>
            {feed === "rising" ? "Growth appears here once we have enough follower history." : "Browse the full database by category, city or budget."}
          </Empty>
        </div>
      ) : (
        <table className={styles.creators}>
          <caption className="sr-only">{feed === "rising" ? "Rising creators with 30-day follower growth" : "Creators added in the past seven days"}</caption>
          <thead>
            <tr>
              <th scope="col">Creator</th>
              {header("followers")}
              {header("avgReelViews")}
              {showTrends && <th scope="col" className={styles.trend}>Recent views</th>}
              {header(comparison)}
              {header("ratePerReel")}
              <th scope="col"><span className="sr-only">Contact and shortlist</span></th>
            </tr>
          </thead>
          <tbody key={`${feed}-${current}`} className="divide-y">
            {rows.map(creator => (
              <CreatorRow key={creator.id} creator={creator} comparison={comparison} showTrends={showTrends} actions={actions} />
            ))}
          </tbody>
        </table>
      )}
      {creators.length > 0 && (
        <div className={cn("flex items-center justify-between border-t py-2 pr-3 pl-4 text-small text-body @2xl:pl-6", !last && "@2xl:hidden")}>
          <div className="@2xl:hidden">{browse}</div>
          <span role="status" className="@max-2xl:sr-only">{full(start + 1)}–{full(start + rows.length)} of {full(sorted.length)} creators</span>
          {last > 0 && <div className="flex items-center gap-1">
            <span aria-hidden className="@2xl:hidden">{current + 1} / {last + 1}</span>
            <Button variant="ghost" size="icon" disabled={!current} aria-label="Previous creators" onClick={() => setPage(current - 1)}><ChevronLeft /></Button>
            <Button variant="ghost" size="icon" disabled={current === last} aria-label="Next creators" onClick={() => setPage(current + 1)}><ChevronRight /></Button>
          </div>}
        </div>
      )}
    </section>
  );
}

function CreatorRow({ creator: c, comparison, showTrends, actions }: {
  creator: ClientCreator;
  comparison: "engagementRate" | "followerGrowth30d";
  showTrends: boolean;
  actions: Actions;
}) {
  const still = useStill();
  const growth = c.followerGrowth30d;
  const saved = actions.lists.some(list => list.creatorIds.includes(c.id));
  return (
    <motion.tr layout={still ? false : "position"} transition={{ duration: .4, ease }} data-testid="creator-row">
      <th scope="row">
        <button className="focus-ring group flex w-full min-w-0 items-center gap-3 rounded-lg text-left" onClick={() => actions.openProfile(c.id)}>
          <Avatar name={c.name} src={c.avatar} className="size-11 text-sm" />
          <span className="min-w-0">
            <span className="block truncate font-medium group-hover:text-primary group-hover:underline">{c.name}</span>
            <span className="block truncate text-small font-normal text-muted-foreground">{[c.category, c.city].filter(Boolean).join(", ")}</span>
          </span>
        </button>
      </th>
      <td data-label={dashboardMetrics.followers} title={full(c.followers)}>{num(c.followers)}</td>
      <td data-label={dashboardMetrics.avgReelViews}>{num(c.avgReelViews)}</td>
      {showTrends && <td className={styles.trend}><ViewTrend views={c.recentPosts.slice(-7).map(post => post.views)} /></td>}
      <td data-label={dashboardMetrics[comparison]}>
        {comparison === "followerGrowth30d" ? <span className={cn(growth !== null && growth > 0 && "text-success")}>{growth !== null && growth > 0 && "+"}{pct(growth)}</span> : pct(c.engagementRate)}
      </td>
      <td className={styles.rate}>
        {c.unlocked && c.ratePerReel != null && c.ratePerReel > 0 ? (
          <>
            {inr(c.ratePerReel)}
            <span className="block font-sans text-xs font-normal text-muted-foreground">
              {isEstimate(c) && "Est. "}{c.platform === "youtube" ? "per video" : "per reel"}
            </span>
          </>
        ) : <span className="font-sans text-small font-normal text-muted-foreground">{c.unlocked ? "Not shared" : "Locked"}</span>}
      </td>
      <td className={styles.actions}>
        <div className="flex items-center justify-end gap-1.5">
          {c.unlocked
            ? <Button variant="outline" size="sm" className="border-transparent bg-secondary text-primary hover:bg-secondary-hover" onClick={() => actions.openProfile(c.id)}>View contact</Button>
            : <UnlockButton busy={actions.unlockingId === c.id} onClick={() => actions.unlock(c.id)} />}
          {actions.listMenu([c.id],
            <Button variant="ghost" size="icon" className="text-primary" aria-label={`Shortlist ${c.name}`} title={saved ? "Manage shortlists" : "Add to shortlist"}>
              <motion.span key={String(saved)} initial={!saved || still ? false : { scale: .65, rotate: -14 }} animate={{ scale: 1, rotate: 0 }} transition={{ duration: .35, ease }}>
                <Bookmark className={cn("size-[18px]", saved && "fill-current")} />
              </motion.span>
            </Button>
          )}
        </div>
      </td>
    </motion.tr>
  );
}
