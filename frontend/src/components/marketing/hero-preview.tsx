"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { Coins, LockOpen, Mail, MapPin, Search, Tag, Wallet } from "lucide-react";
import NumberFlow from "@number-flow/react";
import { Avatar } from "@/components/avatar";
import { QualityBadge } from "@/components/badges";
import { tableSamples as rows } from "@/components/marketing/samples";
import { ease, useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { FREE_UNLOCKS } from "@/config/site";
import { inr, inrShort, maskName, num, pct } from "@/lib/format";
import { parseQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

const briefs = [
  { label: "Fitness", query: "Fitness creators in Pune under ₹10K" },
  { label: "Gaming", query: "Gaming in Hyderabad under ₹15K" },
  { label: "Beauty", query: "Beauty in Ahmedabad under ₹2L" },
];

/** Only the first visit runs the guided demo. Choosing a brief hands control to the visitor. */
export function HeroPreview() {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { once: true, amount: 0.25 });
  const still = useStill();
  const [selected, setSelected] = useState<number | null>(null);
  const [typed, setTyped] = useState(0);
  const [open, setOpen] = useState<string[]>([]);
  const query = briefs[selected ?? 0].query;
  const q = still || selected !== null ? query : query.slice(0, typed);

  useEffect(() => {
    if (!inView || selected !== null || still) return;
    if (typed < query.length) {
      const timer = setTimeout(() => setTyped(typed + 1), typed ? 42 : 450);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => setOpen(["vidhi"]), 1100);
    return () => clearTimeout(timer);
  }, [inView, query, selected, still, typed]);

  // While it types itself, only finished words count, so half a word never empties the list.
  const settled = q === query ? q : q.slice(0, q.lastIndexOf(" ") + 1);
  const f = parseQuery(settled);
  const searching = settled.trim().length > 2;
  const matches = rows.filter((c) => !searching || ((!f.category || c.category === f.category) && (!f.city || c.city === f.city) && c.price <= (f.maxPrice ?? Infinity))).map((c) => c.id);
  const ordered = [...rows].sort((a, b) => Number(matches.includes(b.id)) - Number(matches.includes(a.id)));
  const pills = [
    { icon: Tag, label: "Category", value: f.category },
    { icon: MapPin, label: "City", value: f.city },
    { icon: Wallet, label: "Price per reel", value: f.maxPrice ? `Under ${inrShort(f.maxPrice)}` : undefined },
  ];

  return (
    <div ref={root} className="overflow-hidden rounded-2xl border bg-card text-left shadow-[0_1px_2px_rgb(23_32_27/0.06),0_32px_64px_-32px_rgb(23_32_27/0.3)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
        <span className="font-medium">Try a sample search</span>
        <div role="group" aria-label="Sample brief" className="relative order-last grid w-full grid-cols-3 rounded-full bg-subtle p-1 min-[820px]:order-none min-[820px]:w-auto">
          <span aria-hidden className="absolute top-1 left-1 h-11 w-[calc((100%-0.5rem)/3)] rounded-full bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `translateX(${(selected ?? 0) * 100}%)` }} />
          {briefs.map(({ label }, i) => (
            <button key={label} type="button" aria-pressed={(selected ?? 0) === i} onClick={() => setSelected(i)}
              className="focus-ring relative h-11 rounded-full px-2 text-sm font-medium text-body aria-pressed:text-white sm:px-5">
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs leading-none font-medium text-primary"><Coins className="size-3.5" /> <NumberFlow value={FREE_UNLOCKS - open.length} /> credits</span>
      </div>
      <div className="space-y-3 border-b p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground" strokeWidth={1.75} />
          <p className="min-h-11 rounded-lg border py-3 pr-2 pl-11 text-sm sm:text-[15px]">{q || "Describe the creator you need"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pills.map(({ icon: Icon, label, value }) => (
            <span key={label} className={cn("flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-small font-medium text-body transition-colors duration-300", value && "bg-secondary text-primary")}>
              <Icon className="size-3.5" /> {value ?? label}
            </span>
          ))}
          <span aria-live="polite" className="ml-auto text-small text-muted-foreground">{searching ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "6 creators"}</span>
        </div>
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-small whitespace-nowrap text-muted-foreground *:h-10 *:px-3 *:font-normal">
              <th className="pl-4! sm:w-48 sm:pl-5!">Creator</th><th className="max-[900px]:hidden">Category</th><th className="text-right max-sm:hidden">Followers</th><th className="text-right max-[1200px]:hidden">Reel views</th><th className="text-right max-[1200px]:hidden">Engagement</th><th className="text-right max-md:hidden">Quality</th><th className="text-right">Per reel</th><th className="max-[1200px]:hidden">Verified</th><th className="pr-4! sm:pr-5!"><span className="sr-only">Contact</span></th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((c) => {
              const unlocked = open.includes(c.id);
              const match = matches.includes(c.id);
              return (
                <motion.tr key={c.id} layout={still ? false : "position"} transition={{ duration: 0.5, ease }} className={cn("border-b whitespace-nowrap transition-colors duration-500 last:border-0 hover:bg-subtle *:h-[60px] *:px-3", searching && match && "bg-secondary/60")}>
                  <td className="pl-4! sm:pl-5!"><span className="flex items-center gap-3"><span className="max-sm:hidden"><Avatar name={c.name} /></span><span><span className="block font-medium">{unlocked ? c.name : maskName(c.name)}</span><span className="block text-small text-muted-foreground">{unlocked ? `@${c.handle}` : c.city}</span>
                    {unlocked && <span className="block max-w-36 text-xs break-all whitespace-normal min-[900px]:hidden">collab@{c.handle.replace(".", "")}.example</span>}</span></span></td>
                  <td className="max-[900px]:hidden">{c.category}</td>
                  <td className="text-right font-mono text-small max-sm:hidden">{num(c.followers)}</td>
                  <td className="text-right font-mono text-small max-[1200px]:hidden">{num(c.views)}</td>
                  <td className="text-right font-mono text-small max-[1200px]:hidden">{pct(c.engagement)}</td>
                  <td className="text-right max-md:hidden"><QualityBadge score={c.quality} /></td>
                  <td className="text-right font-mono text-small max-sm:px-1!">{inr(c.price)}</td>
                  <td className="text-small text-muted-foreground max-[1200px]:hidden"><span className="inline-flex items-center gap-2"><span aria-hidden className="flex size-5.5 items-center justify-center rounded-full bg-raised text-[9px] leading-none font-semibold text-foreground">{c.checkedBy}</span> {c.days}d ago</span></td>
                  <td className="pr-4! min-[900px]:w-64 sm:pr-5!">
                    <span className="flex justify-end">
                      <AnimatePresence mode="wait" initial={false}>
                        {unlocked ? (
                          <motion.span key="mail" initial={still ? false : { opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="flex h-9 items-center gap-1.5 text-small"><Mail className="size-3.5 text-primary" /><span className="max-[900px]:hidden">collab@{c.handle.replace(".", "")}.example</span></motion.span>
                        ) : (
                          <motion.span key="lock" exit={still ? undefined : { opacity: 0, scale: 0.96 }} transition={{ duration: 0.15 }}><Button size="sm" variant="outline" className="text-primary max-[900px]:px-2" aria-label={`Unlock example ${maskName(c.name)} for one sample credit`} onClick={() => {
                            setSelected(selected ?? 0);
                            setOpen(ids => ids.includes(c.id) ? ids : [...ids, c.id]);
                          }}><LockOpen /><span className="max-[900px]:hidden">Unlock for 1 credit</span></Button></motion.span>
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

