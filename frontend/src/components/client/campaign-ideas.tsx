"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { Photo } from "@/components/marketing/photo";
import { Empty, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { deadlines, findTemplates, nextDay, occasions, pieces, templates, type Template } from "@/lib/campaign-templates";
import { toPost } from "@/lib/deals";
import { day } from "@/lib/format";
import { cn } from "@/lib/utils";

const FIRST = 5; // One large picture and four small ones fill two rows.
const payment = (t: Template) => (t.pay === "commission" ? `${t.commission}% of sales` : t.pay === "barter" ? "Free product" : "Paid");
const falls = (t: Template) => {
  const next = nextDay(t);
  return next && `${t.about ? "Around " : ""}${day(next)}`;
};

type Pick = (t: Template) => void;

function PhotoCard({ t, onPick, large }: { t: Template; onPick: Pick; large?: boolean }) {
  const next = falls(t), by = deadlines(t);
  return (
    <li className={cn("min-w-0", large && "col-span-2 row-span-2 flex flex-col")}>
      <button type="button" onClick={() => onPick(t)} className={cn("focus-ring group block w-full rounded-xl text-left", large && "flex flex-1 flex-col")}>
        <span className={cn("relative block w-full overflow-hidden rounded-xl", large ? "min-h-56 flex-1" : "aspect-[3/2]")}>
          <Photo name={t.photo} decorative sizes={large ? "(min-width: 1024px) 620px, 100vw" : "(min-width: 1024px) 300px, 50vw"} className="transition-transform duration-500 ease-out group-hover:scale-[1.03]" />
        </span>
        <span className={cn("mt-3 block font-medium underline-offset-4 group-hover:underline", large && "display text-xl leading-tight")}>{t.name}</span>
        <span className="block text-small text-body">{next ?? toPost(t.deliverables)}</span>
        {large && next && <span className="block text-small text-body">Creators apply by {day(by.applyBy)} and post by {day(by.goLive)}</span>}
      </button>
    </li>
  );
}

function Section({ id, title, note, children }: { id: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="display text-xl leading-tight">{title}</h2>
      <p className="mt-1 mb-5 text-sm text-body">{note}</p>
      {children}
    </section>
  );
}

/** Ready briefs by occasion, by product and by goal. Picking one shows the whole brief before anything is filled in. */
export function CampaignIdeas() {
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState<Template>();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const pick: Pick = (t) => { setPicked(t); setOpen(true); };
  const coming = occasions();
  const found = findTemplates(typed);
  return (
    <>
      <div role="search" className="relative mb-9 max-w-2xl">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75} />
        <Input type="search" aria-label="Search ready briefs" placeholder="Search by festival, product or goal" value={typed} onChange={(e) => setTyped(e.target.value)} className="h-13 rounded-xl pl-12 text-base md:text-base" />
      </div>
      {typed.trim() ? (
        found.length ? (
          <ul aria-label="Matching briefs" className="grid grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4">{found.map((t) => <PhotoCard key={t.name} t={t} onPick={pick} />)}</ul>
        ) : (
          <Panel><Empty icon={Search} title={`No ready brief for "${typed.trim()}"`} action={<Button asChild><Link href="/app/campaigns?id=new">Write your own brief</Link></Button>}>Try a festival or a product, like Diwali or skincare.</Empty></Panel>
        )
      ) : (
        <div className="space-y-12">
          <Section id="coming" title="Coming up" note="Festivals and sale days you still have time to plan for, soonest first">
            <ul className="grid grid-cols-2 gap-x-5 gap-y-7 lg:grid-cols-4">{(more ? coming : coming.slice(0, FIRST)).map((t, i) => <PhotoCard key={t.name} t={t} onPick={pick} large={i === 0} />)}</ul>
            {!more && <Button variant="outline" className="mt-6" onClick={() => setMore(true)}>Show {coming.length - FIRST} more occasions <ChevronDown /></Button>}
          </Section>
          <Section id="products" title="For your product" note="Each one is shown to creators in that category">
            <ul className="grid gap-x-5 gap-y-1 sm:grid-cols-2 xl:grid-cols-4">
              {templates.filter((t) => t.group === "industry").map((t) => (
                <li key={t.name}>
                  <button type="button" onClick={() => pick(t)} className="focus-ring group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3.5 rounded-xl p-2 text-left transition-colors hover:bg-subtle">
                    <span className="relative size-16 shrink-0 overflow-hidden rounded-lg"><Photo name={t.photo} decorative sizes="64px" /></span>
                    <span className="min-w-0"><span className="block font-medium">{t.name}</span><span className="block text-small text-body">{toPost(t.deliverables)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <Section id="goals" title="For your goal" note="These suit any product, at any time of year">
            <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
              {templates.filter((t) => t.group === "goal").map((t) => (
                <li key={t.name} className="border-t">
                  <button type="button" onClick={() => pick(t)} className="focus-ring group block w-full rounded py-4 text-left">
                    <span className="block font-medium underline-offset-4 group-hover:underline">{t.name}</span>
                    <span className="block text-small text-body">{toPost(t.deliverables)}, {payment(t)[0].toLowerCase() + payment(t).slice(1)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        {picked && <Preview t={picked} />}
      </Sheet>
    </>
  );
}

function Preview({ t }: { t: Template }) {
  const by = deadlines(t), next = falls(t);
  const facts = [
    ["Each creator makes", toPost(t.deliverables)], ["Payment", payment(t)], ["Apply by", day(by.applyBy)], ["Post by", day(by.goLive)],
    ...(t.categories ? [["Shown to", `${t.categories.join(", ")} creators`]] : []),
  ];
  return (
    <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg [&>[data-slot=sheet-close]]:bg-white/90">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="relative h-52 w-full"><Photo name={t.photo} decorative sizes="512px" /></div>
        <div className="p-6">
          <SheetTitle className="display text-2xl leading-tight">{t.name}</SheetTitle>
          <SheetDescription className="mt-1 text-body">{next ?? "Works at any time of year"}</SheetDescription>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-y py-5">
            {facts.map(([k, v]) => <div key={k}><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
          </dl>
          <h3 className="mt-5 font-medium"><Blanks text={t.title} /></h3>
          <p className="mt-2 leading-relaxed whitespace-pre-line text-body"><Blanks text={t.brief} /></p>
        </div>
      </div>
      <div className="border-t p-4 sm:px-6">
        <Button asChild size="lg" className="w-full"><Link href={`/app/campaigns?id=new&template=${encodeURIComponent(t.name)}`}>Customise this brief</Link></Button>
        <p className="mt-2 text-center text-small text-body">You fill in the marked words. Nobody sees it until you post it.</p>
      </div>
    </SheetContent>
  );
}

/** The words a brand has to fill in, marked the way you'd mark them on paper. */
const Blanks = ({ text }: { text: string }) => pieces(text).map(({ part, blank }, i) =>
  blank ? <mark key={i} className="rounded-sm bg-marigold/25 px-1 text-foreground">{part.slice(1, -1)}</mark> : part);
