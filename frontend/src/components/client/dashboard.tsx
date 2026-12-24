"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, MessageSquare, Search } from "lucide-react";
import { Photo } from "@/components/marketing/photo";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Loaded } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { templates } from "@/lib/campaign-templates";
import { toPost } from "@/lib/deals";
import { count, full } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import { isPlatform } from "@/lib/social";
import { cn } from "@/lib/utils";
import { useCampaigns } from "./use-campaigns";
import { DashboardCreators, RisingCreators } from "./dashboard-creators";
import { SearchBox } from "./search-box";
import { useCreatorActions } from "./use-creator-actions";

type Dashboard = Awaited<ReturnType<typeof creatorService.dashboard>>;

/** Every figure on the page in one open row. */
function Figures({ unlockedThisMonth, lists, pending }: Dashboard) {
  const { data } = useCampaigns();
  const running = data?.filter(c => c.status === "open" || c.status === "private") ?? [];
  const deals = ([["In talks", "offered"], ["Agreed", "agreed"], ["Posted", "posted"], ["Done", "done"]] as const)
    .map(([label, stage]) => ({ label, value: running.reduce((n, c) => n + (c.deals[stage] ?? 0), 0) }));
  const links = [
    { href: "/app/campaigns?tab=shortlists", label: "Shortlists", value: lists },
    { href: "/app/unlocked", label: "Unlocks, 30 days", value: unlockedThisMonth },
    { href: "/app/campaigns?tab=shortlists", label: "Pending requests", value: pending },
  ];
  const number = "display mt-1 block text-xl leading-tight";
  return (
    <div className="grid gap-6 @3xl:flex @3xl:gap-10">
      {/* Nothing to show until the first offer. */}
      {deals.some(d => d.value) && (
        <section className="min-w-0 @3xl:flex-[4] @3xl:border-r @3xl:pr-10">
          <h2 className="text-sm font-medium tracking-normal">
            <Link href="/app/campaigns?tab=yours" className="focus-ring rounded underline-offset-4 hover:text-primary hover:underline">Deals in {count(running.length, "running campaign")}</Link>
          </h2>
          <dl className="mt-3 grid grid-cols-4 gap-4">
            {deals.map(d => <div key={d.label}><dt className="text-small text-body">{d.label}</dt><dd className={number}>{full(d.value)}</dd></div>)}
          </dl>
        </section>
      )}
      <nav aria-labelledby="your-creators" className="min-w-0 @3xl:flex-[3]">
        <h2 id="your-creators" className="text-sm font-medium tracking-normal">Your creators</h2>
        <div className="mt-3 grid grid-cols-3 gap-4">
          {links.map(l => (
            <Link key={l.label} href={l.href} className="focus-ring group flex flex-col justify-between rounded">
              <span className="block text-small text-body underline-offset-4 group-hover:text-primary group-hover:underline">{l.label}</span>
              <span className={number}>{full(l.value)}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

function Replies() {
  const campaigns = useCampaigns();
  if (campaigns.error) return <button className="focus-ring text-left text-sm text-primary underline" onClick={() => void campaigns.refetch()}>Couldn’t load campaign replies. Try again</button>;
  const waiting = campaigns.data?.filter(c => c.waiting > 0);
  if (!waiting?.length) return null;
  const total = waiting.reduce((n, c) => n + c.waiting, 0);
  return <Link href={waiting.length === 1 ? `/app/messages?view=review&campaign=${waiting[0].id}` : "/app/messages?view=review"}
    className="focus-ring flex items-center gap-3 rounded-xl bg-primary px-5 py-4 text-sm text-white hover:bg-primary-hover">
    <MessageSquare className="size-5 shrink-0" />
    <span className="min-w-0 flex-1 truncate">{count(total, "reply", "replies")} needed in {waiting.length === 1 ? waiting[0].title : count(waiting.length, "campaign")}</span>
    <span className="font-medium">Review</span><ChevronRight className="size-4" />
  </Link>;
}

const WAYS = [{ value: "profile", label: "Look up a profile" }, { value: "creators", label: "Search our creators" }] as const;

/** Look-up lives here and nowhere else in the portal. Its result opens under the box. */
function Finder({ open, openProfile }: { open: string | null; openProfile: (id: string) => void }) {
  const router = useRouter();
  const [way, setWay] = useState<(typeof WAYS)[number]["value"]>("profile");
  const [text, setText] = useState("");
  const search = (q: string) => router.push(q.trim() ? `/app/discover?q=${encodeURIComponent(q.trim())}` : "/app/discover");
  const site = open?.split("/")[0];
  return (
    // The border image paints the wash across the whole page behind a centred column.
    <section aria-label="Find a creator" className={cn("mx-auto -mt-6 mb-8 max-w-3xl text-center [border-image:linear-gradient(#fff,#cfe5d8)_fill_0//0_100vw] lg:-mt-8 print:hidden", open ? "py-8" : "pt-12 pb-14 lg:pt-16 lg:pb-16")}>
      {!open && <h1 className="display text-[1.75rem] leading-tight text-balance sm:text-4xl">Who do you want to work with?</h1>}
      <Segmented label="How to search" value={way} onChange={setWay} options={[...WAYS]} className={cn("bg-white/70", !open && "mt-6")} />
      {way === "profile" ? (
        <ProfileSearch key={site} base="/app?profile=" initial={site && isPlatform(site) ? site : undefined} examples={!open} className="mt-4 [&_p]:justify-center [&_p]:text-body" />
      ) : (
        <form role="search" aria-label="Search creators" className="relative mt-4 flex items-center gap-2 rounded-2xl border bg-card p-1.5 focus-within:ring-4 focus-within:ring-ring/25"
          onSubmit={(e) => { e.preventDefault(); search(text); }}>
          <SearchBox value={text} onChange={setText} onSearch={search} onOpen={openProfile} aria-label="Name, category or city" placeholder="Name, category or city" className="h-12 w-auto flex-1 border-0 bg-transparent px-3 focus-visible:ring-0 sm:text-lg md:text-lg" />
          <Button type="submit" className="h-12 rounded-[10px] px-6 text-base"><Search /> Search</Button>
        </form>
      )}
    </section>
  );
}

/** Ready briefs, by picture. Each opens the campaign form already filled in. */
function ReadyBriefs() {
  return (
    <section aria-labelledby="briefs" className="grid min-w-0 overflow-hidden rounded-2xl bg-deep text-white @3xl:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
      <div className="flex flex-col items-start justify-center gap-5 p-6 @3xl:pr-2 @3xl:pl-8">
        <div>
          <h2 id="briefs" className="display text-2xl leading-tight text-balance">Start a campaign from a ready brief</h2>
          <p className="mt-2 text-sm leading-relaxed text-white/80">Pick one, fill in the blanks and post it.</p>
        </div>
        <Button asChild className="bg-marigold text-deep hover:bg-marigold/90"><Link href="/app/campaigns">See all briefs</Link></Button>
      </div>
      <ul className="flex snap-x scroll-px-6 gap-4 overflow-x-auto px-6 pb-6 @3xl:py-6">
        {templates.filter(t => t.group === "goal").map(t => (
          <li key={t.name} className="w-40 shrink-0 snap-start @3xl:w-48">
            <Link href={`/app/campaigns?id=new&template=${encodeURIComponent(t.name)}`} className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-xl"><Photo name={t.photo} decorative sizes="192px" className="transition-transform duration-500 ease-out group-hover:scale-[1.03]" /></span>
              <span className="mt-2.5 block text-[15px] font-medium underline-offset-4 group-hover:underline">{t.name}</span>
              <span className="block text-small text-white/75">{toPost(t.deliverables)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `result` is the profile being looked up, read on the server. */
export function ClientDashboard({ result }: { result: React.ReactNode }) {
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: creatorService.dashboard });
  const actions = useCreatorActions();
  const open = useSearchParams().get("profile");
  return <>
    <Finder open={open} openProfile={actions.openProfile} />
    {open ? <>
      <Link href="/app" className="focus-ring touch-target mb-4 inline-flex items-center gap-1.5 rounded text-small font-medium text-body hover:text-foreground print:hidden"><ArrowLeft className="size-4" /> Dashboard</Link>
      <div className="@container rounded-2xl border bg-card p-4 sm:p-6 print:border-0 print:p-0">{result}</div>
    </> : (
      <div className="@container grid min-w-0 grid-cols-1 gap-8">
        <Replies />
        <Loaded query={query}>{data => <>
          <Figures {...data} />
          <ReadyBriefs />
          <RisingCreators creators={data.rising} open={actions.openProfile} />
          <DashboardCreators creators={data.fresh} actions={actions} />
        </>}</Loaded>
      </div>
    )}
    {actions.overlays}
  </>;
}
