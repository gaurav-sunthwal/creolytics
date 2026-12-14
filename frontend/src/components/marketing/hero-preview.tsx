"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { Coins, LockOpen, Mail, MapPin, Search, Tag, Wallet } from "lucide-react";
import NumberFlow from "@number-flow/react";
import { Avatar } from "@/components/avatar";
import { QualityBadge } from "@/components/badges";
import { Logo } from "@/components/brand";
import { daysSinceCheck, sample } from "@/components/marketing/samples";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { demoUsers } from "@/config/site";
import { inr, inrShort, maskHandle, maskName, num, pct } from "@/lib/format";
import { noFilters, parseQuery, searchCreators } from "@/lib/search";
import { cn } from "@/lib/utils";

const rows = ["cr_010", "cr_018", "cr_066", "cr_024", "cr_086", "cr_034"].map(sample);
const QUERY = "fitness creators in Pune under ₹10K";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A working slice of the app. Once it is on screen it types one search, sorts the matches to the top and unlocks one.
 * Any click or key press hands it over to the visitor.
 */
export function HeroPreview({ compact }: { compact?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { once: true, amount: 0.35 });
  const still = useReducedMotion();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string[]>([]);
  const taken = useRef(false);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!inView) return;
    let stop = false;
    const over = () => stop || taken.current;
    void (async () => {
      if (still) {
        setQ(QUERY);
        return;
      }
      await sleep(900);
      for (let i = 1; i <= QUERY.length; i++) {
        if (over()) return;
        setQ(QUERY.slice(0, i));
        await sleep(42);
      }
      await sleep(1300);
      if (!over()) setOpen(["cr_018"]);
    })();
    return () => { stop = true; };
  }, [inView, still]);

  // While it types itself, only finished words count, so half a word never empties the list.
  const settled = !auto || q === QUERY ? q : q.slice(0, q.lastIndexOf(" ") + 1);
  const f = parseQuery(settled);
  const searching = settled.trim().length > 2;
  const asClient = rows.map((c) => ({ ...c, name: maskName(c.name), handle: maskHandle(c.handle), unlocked: false }));
  const matches = searching ? searchCreators(asClient, { ...noFilters, q: settled }, "relevance", 0).map((c) => c.id) : rows.map((c) => c.id);
  const ordered = [...rows].sort((a, b) => Number(matches.includes(b.id)) - Number(matches.includes(a.id)));
  const pills = [
    { icon: Tag, label: "Category", value: f.category },
    { icon: MapPin, label: "City", value: f.city },
    { icon: Wallet, label: "Price per reel", value: f.maxPrice ? `Under ${inrShort(f.maxPrice)}` : undefined },
  ];

  return (
    <div ref={root} onPointerDown={() => { taken.current = true; }} onKeyDown={() => { taken.current = true; }} className={cn("overflow-hidden rounded-2xl border bg-card text-left shadow-[0_1px_2px_rgb(23_32_27/0.06),0_32px_64px_-32px_rgb(23_32_27/0.3)]", compact && "[&_.wide]:hidden")}>
      <div className="flex h-13 items-center justify-between border-b px-4 sm:px-5">
        <Logo className="text-[15px] [&_img]:h-6" />
        <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs leading-none font-medium text-primary"><Coins className="size-3.5" /> <NumberFlow value={10 - open.length} /> credits</span>
      </div>
      <div className="space-y-3 border-b p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground" strokeWidth={1.75} />
          <input aria-label="Try a search" placeholder="Describe the creator you need" value={q} onChange={(e) => { setAuto(false); setQ(e.target.value); }} className="focus-ring h-11 w-full rounded-lg border bg-card pr-4 pl-11 text-base placeholder:text-muted-foreground sm:text-[15px]" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pills.map(({ icon: Icon, label, value }) => (
            <span key={label} className={cn("flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-small font-medium text-body transition-colors duration-300", value && "bg-secondary text-primary")}>
              <Icon className="size-3.5" /> {value ?? label}
            </span>
          ))}
          <span className="ml-auto text-small text-muted-foreground" aria-live="polite">{searching ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "6 creators"}</span>
        </div>
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-small whitespace-nowrap text-muted-foreground *:h-10 *:px-3 *:font-normal">
              <th className="pl-4! sm:w-56 sm:pl-5!">Creator</th><th className="wide max-md:hidden">Category</th><th className="wide text-right max-sm:hidden">Followers</th><th className="wide text-right max-lg:hidden">Reel views</th><th className="wide text-right max-lg:hidden">Engagement</th><th className="text-right max-sm:hidden">Quality</th><th className="text-right">Per reel</th><th className="max-lg:hidden">Verified</th><th className="wide pr-4! max-sm:hidden sm:pr-5!"><span className="sr-only">Contact</span></th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((c) => {
              const unlocked = open.includes(c.id);
              const match = matches.includes(c.id);
              return (
                <motion.tr key={c.id} layout="position" transition={{ duration: 0.5, ease }} className={cn("border-b whitespace-nowrap transition-colors duration-500 last:border-0 hover:bg-subtle *:h-[60px] *:px-3", searching && match && "bg-secondary/60")}>
                  <td className="pl-4! sm:pl-5!"><span className="flex items-center gap-3"><Avatar name={c.name} /><span><span className="block font-medium">{unlocked ? c.name : maskName(c.name)}</span><span className="block text-small text-muted-foreground">{unlocked ? `@${c.handle}` : c.city}</span></span></span></td>
                  <td className="wide max-md:hidden">{c.category}</td>
                  <td className="wide text-right font-mono text-small max-sm:hidden">{num(c.followers)}</td>
                  <td className="wide text-right font-mono text-small max-lg:hidden">{num(c.avgReelViews)}</td>
                  <td className="wide text-right font-mono text-small max-lg:hidden">{pct(c.engagementRate)}</td>
                  <td className="text-right max-sm:hidden"><QualityBadge score={c.qualityScore} /></td>
                  <td className="text-right font-mono text-small max-sm:pr-4!">{inr(c.ratePerReel)}</td>
                  <td className="text-small text-muted-foreground max-lg:hidden"><span className="inline-flex items-center gap-2"><CheckedBy analyst={c.verifiedBy} /> {daysSinceCheck(c)}d ago</span></td>
                  <td className="wide pr-4! lg:w-72 max-sm:hidden sm:pr-5!">
                    <span className="flex justify-end">
                      <AnimatePresence mode="wait" initial={false}>
                        {unlocked ? (
                          <motion.span key="mail" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="flex h-9 items-center gap-1.5 text-small"><Mail className="size-3.5 text-primary" /> {c.email}</motion.span>
                        ) : (
                          <motion.span key="lock" exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.15 }}><Button size="sm" variant="outline" className="text-primary" tabIndex={match ? 0 : -1} onClick={() => setOpen([...open, c.id])}><LockOpen /> Unlock · 1 credit</Button></motion.span>
                        )}
                      </AnimatePresence>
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

const initials = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2);

/** The two-person check: whoever collected the record, and the admin who approved it. */
export function CheckedBy({ analyst, approver = demoUsers.admin.name }: { analyst: string; approver?: string }) {
  return (
    <span className="flex" title={`Checked by ${analyst}, approved by ${approver}`}>
      <span className="sr-only">Checked by {analyst}, approved by {approver}.</span>
      {[analyst, approver].map((n, i) => (
        <span key={n} aria-hidden className={cn("flex size-5.5 items-center justify-center rounded-full border-2 border-card text-[9px] leading-none font-semibold", i ? "-ml-1.5 bg-primary text-white" : "bg-raised text-foreground")}>{initials(n)}</span>
      ))}
    </span>
  );
}
