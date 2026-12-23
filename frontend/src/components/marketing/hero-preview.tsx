"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { motion, useInView } from "motion/react";
import { LockOpen, Mail, MapPin, Search, Tag, Wallet } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/brand";
import { medianViews, tableSamples } from "@/components/marketing/samples";
import { ease, useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS } from "@/config/site";
import { inr, inrShort, maskName, num, pct } from "@/lib/format";
import { parseQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

const rows = tableSamples.slice(0, 6);
const QUERY = "fitness creators in Pune under ₹10K"; // Finds one of them.
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The last seven reels, oldest first. */
const Reels = ({ views }: { views: number[] }) => <span aria-hidden className="flex h-6 items-end gap-0.5">{views.map((v, i) => <span key={i} style={{ height: `${(v / Math.max(...views)) * 100}%` }} className="w-1 rounded-[1px] bg-sage/70 last:bg-primary" />)}</span>;

/**
 * A picture of Discover with example creators. Once on screen it types one search, moves the match to the top and unlocks it.
 * A click anywhere on it opens the login page, as the client asked.
 */
export function HeroPreview() {
  const root = useRef<HTMLDivElement>(null);
  const started = useInView(root, { once: true, amount: 0.12 });
  const rowsSeen = useInView(root, { once: true, amount: 0.5 });
  const still = useStill();
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState(false);
  const finished = typed === QUERY;

  useEffect(() => {
    if (!started || still) return;
    let stop = false;
    void (async () => {
      await sleep(1500);
      for (let i = 1; i <= QUERY.length && !stop; i++) {
        setTyped(QUERY.slice(0, i));
        await sleep(45);
      }
    })();
    return () => { stop = true; };
  }, [started, still]);

  // The unlock waits until the rows are on screen, so nobody misses it.
  useEffect(() => {
    if (!finished || !rowsSeen) return;
    const t = setTimeout(() => setDone(true), 1400);
    return () => clearTimeout(t);
  }, [finished, rowsSeen]);

  // With motion off, show how it ends. While it types, only finished words count, so half a word never empties the list.
  const q = still ? QUERY : typed;
  const f = parseQuery(q === QUERY ? q : q.slice(0, q.lastIndexOf(" ") + 1));
  const searching = !!(f.category || f.city || f.maxPrice);
  const matches = rows.filter((c) => (!f.category || c.category === f.category) && (!f.city || c.city === f.city) && (!f.maxPrice || c.price <= f.maxPrice));
  const ordered = searching ? [...matches, ...rows.filter((c) => !matches.includes(c))] : rows;
  const pills = [
    { icon: Tag, label: "Category", value: f.category },
    { icon: MapPin, label: "City", value: f.city },
    { icon: Wallet, label: "Price per reel", value: f.maxPrice ? `Under ${inrShort(f.maxPrice)}` : undefined },
  ];

  return (
    <div ref={root} className="relative">
      <Link href="/login" aria-label="Log in to search creators" className="focus-ring absolute inset-0 z-10 rounded-xl" />
      <div inert className="overflow-hidden rounded-xl border bg-card text-left shadow-[0_1px_2px_rgb(23_32_27/0.06),0_40px_80px_-32px_rgb(16_36_29/0.35)]">
        <div className="flex h-13 items-center justify-between border-b px-4 sm:px-5">
          <Logo className="text-[15px] [&_img]:h-6" />
          <span className="figures text-small text-muted-foreground"><NumberFlow value={FREE_UNLOCKS - (done || still ? 1 : 0)} className="font-medium text-foreground" /> credits left</span>
        </div>
        <div className="space-y-3 border-b p-4 sm:p-5">
          <p className="flex h-11 items-center gap-2.5 overflow-hidden rounded-lg border px-3.5 whitespace-nowrap max-sm:text-sm">
            <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />{q || <span className="text-muted-foreground">Describe the creator you need</span>}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {pills.map(({ icon: Icon, label, value }) => <span key={label} className={cn("flex h-8 items-center gap-1.5 rounded-full px-3 text-small font-medium transition-colors duration-300", value ? "bg-secondary text-primary" : "bg-muted text-body")}><Icon className="size-3.5" /> {value ?? label}</span>)}
            <span className="ml-auto text-small text-muted-foreground max-sm:hidden">{searching ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : `${rows.length} creators`}</span>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-small whitespace-nowrap text-muted-foreground *:h-10 *:px-3 *:font-medium">
              <th className="pl-4! sm:pl-5!">Creator</th><th className="max-md:hidden">Category</th><th className="text-right">Followers</th><th className="text-right max-lg:hidden">Median views</th><th className="text-right max-sm:hidden">Engagement</th><th className="text-right max-md:hidden">Per reel</th><th className="pl-8! max-lg:hidden">Verified</th><th className="pr-4! text-right max-sm:hidden sm:pr-5!">Contact</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((c) => {
              const match = searching && matches.includes(c);
              const open = (done || still) && match;
              return (
                <motion.tr key={c.id} layout={still ? false : "position"} transition={{ duration: 0.5, ease }} className={cn("border-b whitespace-nowrap transition-colors duration-500 last:border-0 *:h-[60px] *:px-3 *:transition-opacity *:duration-500", match ? "bg-secondary/70" : searching && "*:opacity-65")}>
                  <th scope="row" className="pl-4! text-left font-normal sm:pl-5!"><span className="flex items-center gap-3"><Avatar name={c.name} src={`/portraits/${c.id}.webp`} /><span><span className="block font-medium">{open ? c.name : maskName(c.name)}</span><span className="block text-small text-muted-foreground">{c.city}</span></span></span></th>
                  <td className="max-md:hidden">{c.category}</td>
                  <td className="text-right figures">{num(c.followers)}</td>
                  <td className="max-lg:hidden"><span className="flex items-center justify-end gap-3"><Reels views={c.reels} /><span className="figures w-12 text-right">{num(medianViews(c))}</span></span></td>
                  <td className="text-right figures max-sm:hidden">{pct(c.engagement)}</td>
                  <td className="text-right figures max-md:hidden">{inr(c.price)}</td>
                  <td className="pl-8! text-muted-foreground max-lg:hidden">{c.days} days ago</td>
                  <td className="pr-4! max-sm:hidden sm:w-52 sm:pr-5!">
                    <span className="flex h-9 items-center justify-end">
                      {open
                        ? <motion.span initial={still ? false : { opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="flex items-center gap-1.5 text-small"><Mail className="size-3.5 text-primary" /> {c.id}@example.com</motion.span>
                        : <Button size="sm" variant={match && finished ? "default" : "ghost"} className={cn(!(match && finished) && "-mr-3 text-primary")}><LockOpen /> Unlock</Button>}
                    </span>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
