"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChartNoAxesColumn, Check, ContactRound, ListChecks, Megaphone } from "lucide-react";
import { Channel, Chip } from "@/components/badges";
import { useLeads } from "@/components/campaigns";
import { Connect } from "@/components/connect";
import { dealsQuery, Due, feeLabel } from "@/components/deals";
import { Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Profile } from "@/components/profile";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { site } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { price, toPost } from "@/lib/deals";
import { count, inr } from "@/lib/format";
import { useHome, type Home as HomeData } from "@/lib/home";
import { PLATFORMS, setPlatform, type Platform } from "@/lib/platform";
import { SLOW } from "@/lib/session";
import { cn } from "@/lib/utils";
import { nextStep, payments, waitsForMe, type Row } from "@/lib/work";

export function Home() {
  return <Loaded query={useHome()}>{(home) => <Content home={home} />}</Loaded>;
}

function Content({ home }: { home: HomeData }) {
  const recheck = useAction(() => api<void>("/creator/recheck", { method: "POST", timeout: SLOW }));
  if (home.state === "draft" || home.state === "changes") return <Profile />;
  if (home.state === "connect") {
    const other = home.platform === "youtube" ? "instagram" : "youtube";
    const existing = home.platforms[other]?.handle;
    return <>
      <PageHeader title={existing ? "Add a channel" : "Connect your first channel"}>
        {existing ? "Your channels share one profile. Your contact details carry over." : "Choose Instagram or YouTube. We’ll import your profile and available dashboard insights."}
      </PageHeader>
      {existing && <Button variant="outline" className="mb-4" onClick={() => setPlatform(other)}>Back to @{existing}</Button>}
      <Connect home={home} />
    </>;
  }
  if (home.state === "unlisted")
    return (
      <>
        <PageHeader title={`@${home.handle} isn't listed yet`}>The account is yours, that part is done.</PageHeader>
        <Panel className="p-5">
          <p className="text-lead">{home.problem ?? "We haven't read your account yet."}</p>
          <p className="mt-2 text-body">Come back when this has changed and check again. You don&apos;t need to prove the account a second time. Questions: {site.contact}</p>
          <Button className="mt-5" loading={recheck.busy} onClick={() => recheck.run([])}>Check again</Button>
        </Panel>
      </>
    );
  return <Overview home={home} />;
}

const NOTICES: Partial<Record<HomeData["state"], [title: string, text: string, button?: string, href?: string]>> = {
  checking: ["We're checking your account", "It looks like it may belong to a brand or a shop, so a person on our team will look first. We'll tell you here."],
  hidden: ["You're hidden", "Brands can't find you or send new offers. Deals you already have carry on.", "Show me again", "/settings"],
  closed: ["This profile is closed", `Write to us at ${site.contact} if you think this is a mistake.`],
};

function Notice({ home }: { home: HomeData }) {
  // Our team added them before they joined, so they have never agreed to anything or checked their price.
  const n = home.state === "live" && !home.agreed ? ["You were already in Discover", "Our team added you from your public profile. Check your price and details, and add your work email.", "Check my profile", "/profile"] : NOTICES[home.state];
  if (!n) return null;
  const [title, text, button, href] = n;
  return (
    <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-subtle p-5">
      <div className="min-w-0 flex-1 basis-64"><h2 className="text-lg">{title}</h2><p className="mt-1 max-w-prose text-body">{home.state === "changes" || home.state === "closed" ? [home.problem, text].filter(Boolean).join(" ") : text}</p></div>
      {button && href && <Button asChild><Link href={href}>{button}</Link></Button>}
    </section>
  );
}

function Overview({ home }: { home: HomeData }) {
  const deals = useQuery(dealsQuery);
  const { data: leads } = useLeads();
  const rows = deals.data ?? [];
  const action = rows.filter(waitsForMe).sort((a, b) => (a.campaign.goLive ?? "9").localeCompare(b.campaign.goLive ?? "9"));
  const upcoming = rows.filter((d) => d.status === "agreed" && d.campaign.goLive).sort((a, b) => a.campaign.goLive!.localeCompare(b.campaign.goLive!));
  const channels = (Object.entries(home.platforms) as [Platform, { state: string; handle: string }][]).filter(([, x]) => x.handle && x.state !== "connect");
  const first = home.name?.split(" ")[0];
  return (
    <>
      <div className="mb-7">
        <h1 className="display text-[clamp(1.85rem,1.45rem+1.3vw,2.6rem)] leading-[1.1]">{first ? `Hello, ${first}` : "Overview"}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">{channels.map(([p, x]) => <Channel key={p} platform={p} handle={x.handle} />)}</p>
      </div>
      <Notice home={home} />
      {deals.error ? (
        <Loaded query={deals}>{() => null}</Loaded>
      ) : deals.isPending ? (
        <Skeleton className="mb-8 h-44 w-full rounded-2xl" />
      ) : !rows.length ? (
        <GetStarted home={home} matches={leads?.length ?? 0} />
      ) : action.length ? (
        <section aria-labelledby="todo" className="mb-8">
          <h2 id="todo" className="display mb-3 text-xl">Needs your action <span className="font-mono text-base text-muted-foreground tabular-nums">{action.length}</span></h2>
          <ul className="space-y-3">{action.map((d, i) => <li key={d.id}><ActionCard d={d} primary={i === 0} /></li>)}</ul>
        </section>
      ) : (
        <p className="mb-8 flex items-center gap-3 rounded-2xl border bg-subtle px-5 py-4 text-body"><Check aria-hidden className="size-5 shrink-0 text-success" /><span><span className="font-medium text-foreground">You&apos;re all caught up.</span> Nothing needs you right now. We&apos;ll notify you when a brand replies.</span></p>
      )}
      {rows.length > 0 && (
        <div className="mb-8 grid items-start gap-6 lg:grid-cols-2">
          <Panel title="Upcoming deadlines" actions={<Link href="/deals" className="focus-ring rounded text-sm font-medium text-primary hover:underline">All deals</Link>}>
            {upcoming.length ? (
              <ul className="divide-y border-t">{upcoming.slice(0, 5).map((d) => (
                <li key={d.id}><Link href={`/deals/${d.id}`} className="focus-ring flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-subtle">
                  <span className="min-w-0"><span className="block truncate font-medium">{d.brand.name}</span><span className="block truncate text-small text-body">{toPost(d.campaign.deliverables)} · {PLATFORMS[d.platform].label}</span></span>
                  <span className="shrink-0 text-right text-small"><Due iso={d.campaign.goLive} /></span>
                </Link></li>
              ))}</ul>
            ) : <p className="px-5 pb-5 text-body">No posting dates coming up.</p>}
          </Panel>
          <Payments rows={rows} />
        </div>
      )}
      {["live", "hidden", "checking"].includes(home.state) && <Discovery home={home} matches={leads?.length ?? 0} />}
    </>
  );
}

function ActionCard({ d, primary }: { d: Row; primary: boolean }) {
  const n = nextStep(d);
  const facts: [string, React.ReactNode][] = [
    ["Deliverable", toPost(d.campaign.deliverables)],
    ["Post by", <Due key="d" iso={d.campaign.goLive} done={n.action === "Record payment"} />],
    [feeLabel(d), <span key="f" className="font-mono font-medium tabular-nums">{price(d)}</span>],
    ["Next", n.who === "you" ? `You: ${n.text.toLowerCase()}` : d.unread ? "You: read the new message" : n.text],
  ];
  return (
    <article className="rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-medium">{d.brand.name}</span><Channel platform={d.platform} />{d.unread && <Chip tone="accent">New message</Chip>}</p>
          <h3 className="mt-0.5 truncate text-body">{d.campaign.title}</h3>
        </div>
        <Button asChild variant={primary ? "default" : "outline"}><Link href={d.unread || d.status === "offered" ? `/messages?deal=${d.id}` : `/deals/${d.id}`}>{d.unread && d.status !== "offered" ? "View chat" : n.action ?? "Reply"} <ArrowRight /></Link></Button>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t pt-4 text-small md:grid-cols-4">
        {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-muted-foreground">{k}</dt><dd className="mt-0.5 text-foreground">{v}</dd></div>)}
      </dl>
    </article>
  );
}

function Payments({ rows }: { rows: Row[] }) {
  const p = payments(rows);
  return (
    <Panel title="Payments" note="Brands pay you directly. Received means you recorded it.">
      {p.deals ? (
        <dl className="grid border-t sm:grid-cols-3">
          {([["Agreed", p.agreed], ["Received", p.received], ["Not recorded", p.open]] as const).map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 border-b px-5 py-3 last:border-b-0 sm:block sm:border-r sm:border-b-0 sm:py-4 sm:last:border-r-0"><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-1 font-mono text-lg font-medium tabular-nums [overflow-wrap:anywhere]">{inr(v)}</dd></div>
          ))}
        </dl>
      ) : <p className="px-5 pb-5 text-body">No paid deals yet. Barter and commission deals don&apos;t count here until a fee is known.</p>}
    </Panel>
  );
}

function GetStarted({ home, matches }: { home: HomeData; matches: number }) {
  const steps: [string, string, string, string, boolean][] = [
    ["Check your profile", "Brands see your name, category, city and rates.", "/profile", "Open profile", home.agreed],
    ["Preview your media kit", "This is what a brand sees after it unlocks you.", "/media-kit", "Open media kit", false],
    ["Apply to a campaign", matches ? `${count(matches, "campaign")} match you right now.` : "None match yet. We'll notify you when one does.", "/campaigns", matches ? "See matches" : "See criteria", false],
  ];
  return (
    <section aria-labelledby="start" className="mb-8 rounded-2xl border bg-card p-5 sm:p-6">
      <h2 id="start" className="display text-xl">Get your first deal</h2>
      <p className="mt-1 text-body">No deals yet. These three steps help brands pick you.</p>
      <ol className="mt-5 divide-y border-t">
        {steps.map(([title, text, href, button, done], i) => (
          <li key={title} className="flex flex-wrap items-center gap-4 py-4">
            <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-sm", done ? "bg-success-soft text-success" : "bg-secondary text-primary")}>{done ? <Check className="size-4" /> : i + 1}</span>
            <span className="min-w-0 flex-1 basis-48"><span className="block font-medium">{title}{done && <span className="sr-only"> (done)</span>}</span><span className="block text-small text-body">{text}</span></span>
            <Button asChild variant={i === 2 ? "default" : "outline"} size="sm"><Link href={href}>{button}</Link></Button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Discovery({ home, matches }: { home: HomeData; matches: number }) {
  const i = home.interest;
  if (!i) return null;
  return (
    <section aria-labelledby="disc">
      <h2 id="disc" className="display mb-3 text-xl">Discovery</h2>
      <Stats>
        <Stat icon={ContactRound} label="Contact unlocks" value={i.unlocked} note={`${i.unlockedThisMonth} in the last 30 days`} />
        <Stat icon={ListChecks} label="Brand shortlists" value={i.shortlisted} note="Brands considering you" />
        <Stat icon={Megaphone} label="Campaign matches" value={matches} note={<Link href="/campaigns" className="focus-ring rounded text-primary underline underline-offset-4">{matches ? "See them" : "See criteria"}</Link>} />
        <Stat icon={ChartNoAxesColumn} label={`${PLATFORMS[home.platform].label} score`} value={home.score ?? "Not yet"} note={<Link href="/report" className="focus-ring rounded text-primary underline underline-offset-4">How it&apos;s worked out</Link>} />
      </Stats>
      <p className="text-small text-muted-foreground">
        {i.asked > 0 && `${count(i.asked, "brand")} asked us to add you. `}
        Brand names stay private until they send you an offer or you apply to them.
      </p>
    </section>
  );
}
