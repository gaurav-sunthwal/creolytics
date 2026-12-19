"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { ease, useStill } from "@/components/motion";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Bookmark, Check, ChevronDown, Compass, Search, UsersRound, LayoutGrid } from "lucide-react";
import { CreatorBrowser } from "@/components/marketing/creator-browser";
import { FlowPath } from "./flow";
import { GoArrow } from "@/components/marketing/go-arrow";
import { costPerThousand, medianViews, tableSamples, type Sample } from "@/components/marketing/samples";
import { Button } from "@/components/ui/button";
import { ViewTrend } from "@/components/view-trend";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { full, inr, num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";

const columns = {
  "Followers": (c: Sample) => c.followers,
  "Median views": medianViews,
  "Engagement": (c: Sample) => c.engagement,
  "Per reel": (c: Sample) => c.price,
  "Per 1K views": costPerThousand,
};
type Column = keyof typeof columns;
type SortOrder = { column: Column; ascending: boolean };

const categories = [...new Set(tableSamples.map(c => c.category))].sort();
const ranges = [
  { label: "Under 10K", min: 0, max: 9999 },
  { label: "10K to 1L", min: 10000, max: 100000 },
  { label: "Over 1L", min: 100001, max: Infinity },
];

function Filter({ label, options, value, onChange }: {
  label: string; options: string[]; value: string; onChange: (value: string) => void;
}) {
  const Icon = label === "Category" ? LayoutGrid : UsersRound;
  return (
    <label className={cn("relative flex h-11 items-center gap-1 rounded-full border px-2 text-[13px] sm:gap-2 sm:px-3 sm:text-sm font-medium transition-colors hover:border-primary/50 has-focus-visible:ring-2 has-focus-visible:ring-ring", value && "border-primary/30 bg-secondary text-primary")}>
      <Icon aria-hidden className="size-4 max-sm:hidden" />{value || label}<ChevronDown aria-hidden className="size-4" />
      <select aria-label={label} className="absolute inset-0 size-full cursor-pointer opacity-0" value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{label === "Category" ? "All categories" : "Any follower count"}</option>
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

function Thumbnail({ creator }: { creator: Sample }) {
  return <Image src={`/portraits/${creator.id}.webp`} alt="" width={80} height={80} unoptimized className="size-10 shrink-0 rounded-full object-cover max-[350px]:size-8" />;
}

function Profile({ creator, saved, toggle }: { creator: Sample; saved: boolean; toggle: () => void }) {
  const views = medianViews(creator);
  const still = useStill();
  return (
    <Dialog>
      <DialogTrigger className="focus-ring flex min-h-11 items-center gap-2 sm:gap-3 rounded-lg text-left hover:text-primary hover:underline">
        <Thumbnail creator={creator} />
        <span>{creator.name}<span className="block text-xs font-normal text-body sm:hidden">{creator.category}, {num(creator.followers)}</span></span>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto max-sm:p-4">
        <DialogHeader>
          <Image alt="" width={80} height={80} unoptimized src={`/portraits/${creator.id}.webp`} className="mb-1 rounded-full max-sm:mx-auto" />
          <DialogTitle>{creator.name}</DialogTitle>
          <DialogDescription>Sample {creator.category.toLowerCase()} profile from {creator.city}. Figures are illustrative.</DialogDescription>
        </DialogHeader>
        <dl className="divide-y">
          {[["Followers", full(creator.followers)], ["Engagement", pct(creator.engagement)], ["Median reel views", full(views)], ["Rate per reel", inr(creator.price)], ["Cost per 1,000 views", inr(costPerThousand(creator))]].map(([k, v]) => (
            <div key={k} className="flex justify-between py-2"><dt className="text-body">{k}</dt><dd className="font-medium">{v}</dd></div>
          ))}
        </dl>
        <div>
          <p className="font-medium">Views on the last seven reels</p>
          <ol className="mt-4 flex justify-between gap-1 max-[375px]:text-[10px]">{creator.reels.map((v, i) => (
            <li key={i} className="flex h-24 flex-1 flex-col items-center justify-end gap-1 text-xs max-[375px]:text-[10px]">
              <motion.span className="w-full origin-bottom rounded-t bg-primary" style={{ height: `${72 * v / Math.max(...creator.reels)}%` }}
                initial={still ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ease, duration: .6, delay: .1 + i * .055 }} />{num(v)}
            </li>
          ))}</ol>
        </div>
        <p className="text-sm text-body">Example quote confirmed by the creator {creator.days} days ago. Cost per 1,000 views uses past performance. Actual reach will vary.</p>
        <Button onClick={toggle} variant={saved ? "outline" : "default"}>{saved ? <Check /> : <Bookmark />}{saved ? "Remove from shortlist" : "Add to shortlist"}</Button>
      </DialogContent>
    </Dialog>
  );
}

export function HeroPreview() {
  const still = useStill();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [followers, setFollowers] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [shortlist, setShortlist] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const [trail, setTrail] = useState<{ id: string; d: string }>();
  const [sort, setSort] = useState<SortOrder>();
  const range = ranges.find(r => r.label === followers);
  const matches = tableSamples.filter(c => (c.name + " " + c.category).toLowerCase().includes(query.trim().toLowerCase()) && (!category || category === c.category) && (!range || (c.followers >= range.min && c.followers <= range.max)));
  const rows = shortlist ? tableSamples.filter(c => saved.includes(c.id)) : matches;
  // Both branches above create a fresh list. Never reorder the shared samples.
  if (sort) {
    const value = columns[sort.column];
    rows.sort((a, b) => (value(a) - value(b)) * (sort.ascending ? 1 : -1));
  }
  function header(column: Column, visibility = "") {
    const selected = sort?.column === column;
    const Icon = !selected ? ArrowUpDown : sort.ascending ? ArrowUp : ArrowDown;
    return (
      <th scope="col" className={cn("text-right", visibility)} aria-sort={selected ? (sort.ascending ? "ascending" : "descending") : undefined}>
        <button className="focus-ring inline-flex min-h-11 items-center gap-1 rounded whitespace-nowrap hover:text-primary"
          aria-label={`Sort by ${column.toLowerCase()}`}
          onClick={() => setSort({ column, ascending: selected ? !sort.ascending : column.startsWith("Per ") })}>
          {column}<Icon size={13} className={selected ? "text-primary" : "text-body/70"} />
        </button>
      </th>
    );
  }
  function toggle(id: string, source?: HTMLButtonElement) {
    setSaved(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);
    if (!source || still || saved.includes(id) || !counter.current || !workspace.current) {
      setTrail(undefined);
      return;
    }
    // Travel from the bookmark to its destination, even in a filtered or mobile table.
    const box = workspace.current.getBoundingClientRect();
    const center = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      return [rect.left - box.left + rect.width / 2, rect.top - box.top + rect.height / 2];
    };
    const [x, y] = center(source);
    const [endX, endY] = center(counter.current);
    setTrail({ id, d: `M${x} ${y} C${x} ${endY} ${endX + (x - endX) * .4} ${endY} ${endX} ${endY}` });
  }
  function selectCategory(value: string) {
    setCategory(value);
    setShortlist(false);
  }
  function browse(value: string) {
    setSort(undefined);
    setQuery("");
    setFollowers("");
    selectCategory(value);
    document.getElementById("profile")?.scrollIntoView({ block: "start" });
  }

  return (
    <section aria-labelledby="home-title" className="overflow-clip bg-[#f4f7f2] pb-10">
      <div className="bg-[#092f29] pb-56">
        <div className="mx-auto max-w-[1640px]"><CreatorBrowser onSelect={browse} /></div>
      </div>
      <div className="wrap -mt-56">
        <div id="profile" tabIndex={-1} className="rise rounded-[24px] border border-white/30 bg-white/15 p-1 shadow-[0_24px_64px_-36px_#122d2c66] [--d:220ms] [--rise:36px] sm:rounded-[30px] sm:p-2">
          <div ref={workspace} className="relative overflow-hidden rounded-[19px] bg-white text-[#153932] sm:rounded-[22px]">
            {trail && <svg key={trail.id} aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full text-primary"
              onAnimationEnd={() => setTrail(undefined)}>
              <motion.path d={trail.d} stroke="currentColor" strokeWidth={1.5} fill="none"
                initial={{ opacity: 0 }} animate={{ opacity: [0, .28, 0] }} transition={{ duration: .75 }} />
              <FlowPath d={trail.d} cycles={1} width={3} duration={.75} length={.065} />
            </svg>}
            <div className="flex items-center gap-4 border-b px-3 max-[355px]:gap-2 sm:gap-7 sm:px-6">
              {["Discover", "Shortlist"].map((title, i) => {
                const active = shortlist === !!i;
                const Icon = i ? Bookmark : Compass;
                return (
                  <button type="button" key={title} aria-pressed={active} onClick={() => { setShortlist(!!i); if (!i && sort?.column === "Per 1K views") setSort(undefined); }}
                    className={cn("focus-ring relative flex h-13 items-center gap-1.5 text-sm font-medium sm:h-15 sm:gap-2 sm:text-base", active ? "text-primary" : "text-body hover:text-foreground")}>
                    <Icon className="size-5 max-[420px]:hidden" />{title}
                    {!!i && <motion.span ref={counter} key={saved.length} initial={false}
                      animate={still ? {} : { scale: [1, 1.4, 1] }}
                      transition={{ duration: .4, delay: trail ? .58 : 0 }}
                      className="rounded-full bg-secondary px-2 text-xs leading-5 text-primary">{saved.length}</motion.span>}
                    {active && <motion.span layoutId="workspace-line" className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-primary" transition={{ duration: still ? 0 : .38, ease }} />}
                  </button>
                );
              })}
              <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap text-xs text-body max-[355px]:text-[11px] sm:text-sm"><span className="size-2 rounded-full bg-[#53a478]" />Sample data</span>
            </div>
            {!shortlist && <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-6 sm:py-4">
              <label className="relative mr-auto flex h-11 w-full items-center gap-2 rounded-full border bg-subtle/60 px-4 text-body focus-within:ring-2 focus-within:ring-ring sm:w-auto sm:max-w-[440px] sm:flex-1">
                <Search size={17} />
                <input type="search" aria-label="Search sample creators" placeholder="Search name or category" className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground sm:text-sm" value={query} onChange={e => setQuery(e.target.value)} />
              </label>
              <Filter label="Category" value={category} options={categories} onChange={selectCategory} />
              <Filter label="Followers" value={followers} options={ranges.map(r => r.label)} onChange={setFollowers} />
              {(query || category || followers || sort) && <button className="focus-ring min-h-11 px-1 text-sm text-primary hover:underline" onClick={() => browse("")}>Reset</button>}
            </div>}
            <table className="w-full text-left text-sm max-[350px]:text-[13px] max-[350px]:[&_td]:px-1 max-[350px]:[&_th]:px-1">
              <caption className="sr-only">Sample Instagram creators. Select a name for details or bookmark creators to compare.</caption>
              <thead className="border-y bg-subtle/70 text-small text-body">
                <tr className="*:h-10 *:px-2 *:font-medium sm:*:px-3">
                  <th className="pl-3! sm:pl-6!">Creator</th><th className="max-sm:hidden">Category</th>
                  {header("Followers", "max-sm:hidden")}
                  {header("Median views", "max-[880px]:hidden")}
                  <th className="text-right max-[1120px]:hidden">Last 7 reels</th>
                  {header("Engagement", "max-md:hidden")}
                  {header("Per reel")}
                  {shortlist && header("Per 1K views", "max-[880px]:hidden")}
                  <th className="w-14 sm:w-22"><span className="sr-only">Shortlist</span></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map(c => {
                  const picked = saved.includes(c.id);
                  return (
                    <motion.tr layout={still ? false : "position"} transition={{ duration: .42, ease }} key={c.id} className="transition-colors hover:bg-subtle/50 *:h-[66px] *:px-2 sm:*:px-3">
                      <th scope="row" className="pl-3! font-medium sm:pl-6!"><Profile creator={c} saved={picked} toggle={() => toggle(c.id)} /></th>
                      <td className="text-body max-sm:hidden"><span className="rounded-lg bg-[#f1f5f1] px-2.5 py-1 text-[13px]">{c.category}</span></td>
                      <td className="text-right max-sm:hidden">{num(c.followers)}</td>
                      <td className="text-right max-[880px]:hidden">{num(medianViews(c))}</td>
                      <td className="text-right max-[1120px]:hidden"><ViewTrend views={c.reels} /></td>
                      <td className="text-right max-md:hidden">{pct(c.engagement)}</td>
                      <td className="text-right font-medium">{inr(c.price)}{shortlist && <span className="block text-xs text-body min-[880px]:hidden">{inr(costPerThousand(c))}/1K views</span>}</td>
                      {shortlist && <td className="text-right max-[880px]:hidden">{inr(costPerThousand(c))}</td>}
                      <td className="pr-2! text-right sm:pr-4!">
                        <Button variant="ghost" size="icon" className="text-primary" aria-label={`Shortlist ${c.name}`} aria-pressed={picked} onClick={event => toggle(c.id, event.currentTarget)}><motion.span key={String(picked)} initial={still || !picked ? false : { scale: .5, rotate: -18 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 13 }}><Bookmark className={cn("size-[18px]", picked && "fill-current")} /></motion.span></Button>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && <div className="px-4 py-8 text-center">
              <p className="text-body">{shortlist ? "Bookmark a creator to compare their rates here." : "No sample profiles match your search."}</p>
              <Button variant="outline" className="mt-4" onClick={() => browse("")}>Show all creators</Button>
            </div>}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t px-4 py-4 sm:px-6">
              <p className="text-small text-body" role="status">{rows.length} {rows.length === 1 ? "example" : "examples"}. {shortlist ? "Cost per 1K views uses the median of the last seven reels." : "Select a name to see the profile. Bookmarks stay in this preview."}</p>
              <Button asChild><Link href="/signup">Sign up to search<GoArrow /></Link></Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
