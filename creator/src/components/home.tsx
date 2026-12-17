"use client";

import { ContactRound, ListChecks, Megaphone, ChartNoAxesColumn } from "lucide-react";

import Link from "next/link";
import { useLeads } from "@/components/campaigns";
import { Connect } from "@/components/connect";
import { DealRows, useWaiting } from "@/components/deals";
import { Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { site } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { count, num } from "@/lib/format";
import { useHome, type Home as HomeData } from "@/lib/home";
import { SLOW } from "@/lib/session";

export function Home() {
  return <Loaded query={useHome()}>{(home) => <Content home={home} />}</Loaded>;
}

function Content({ home }: { home: HomeData }) {
  const recheck = useAction(() => api<void>("/creator/recheck", { method: "POST", timeout: SLOW }));
  if (home.state === "connect")
    return <><PageHeader title="Connect your Instagram">One step, then brands can find you. It&apos;s free.</PageHeader><Connect home={home} /></>;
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
  return (
    <>
      <PageHeader actions={home.state === "live" && <Button asChild><Link href="/campaigns"><Megaphone /> Explore campaigns</Link></Button>} title={home.name ? `Hello, ${home.name.split(" ")[0]}` : `@${home.handle}`}>{home.state === "live" ? "Brands can find you in Discover." : undefined}</PageHeader>
      <Notice home={home} />
      {["live", "hidden", "checking"].includes(home.state) && <Interest home={home} />}
    </>
  );
}

const NOTICES: Partial<Record<HomeData["state"], [title: string, text: string, button?: string, href?: string]>> = {
  draft: ["Finish your profile to go live", "Your account passed our checks. Add your prices and a work email, then publish.", "Finish my profile", "/profile"],
  checking: ["We're checking your account", "It looks like it may belong to a brand or a shop, so a person on our team will look first. We'll tell you here."],
  changes: ["Your profile needs a change", "", "Fix my profile", "/profile"],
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

function Interest({ home }: { home: HomeData }) {
  const { data: waiting = [] } = useWaiting();
  const { data: leads } = useLeads();
  const i = home.interest!;
  return (
    <>
      {waiting.length > 0 && (
        <Panel title="Waiting for you" className="mb-5"><DealRows rows={waiting} /></Panel>
      )}
      <Stats>
        <Stat featured icon={ContactRound} label="Contact views" value={i.unlocked} note={`${i.unlockedThisMonth} brands in 30 days`} />
        <Stat icon={ListChecks} label="Brand shortlists" value={i.shortlisted} note="Brands considering you" />
        <Stat icon={Megaphone} label="Campaign matches" value={leads?.length ?? 0} note={leads?.length ? <Link href="/campaigns" className="focus-ring rounded text-primary underline underline-offset-4">See them</Link> : "We'll tell you about new ones"} />
        <Stat icon={ChartNoAxesColumn} label="Your score" value={home.score ?? "None yet"} note={home.followers ? `${num(home.followers)} followers` : undefined} />
      </Stats>
      <div className="mb-5 grid gap-5 md:grid-cols-2">
        <Panel title="My deals" actions={<Link href="/deals" className="focus-ring text-sm font-medium text-primary hover:underline">View deals</Link>}>
          <dl className="mx-5 divide-y border-t pb-3">
            {([["offered", "Offers"], ["agreed", "Agreed"], ["posted", "Posted"], ["done", "Completed"]] as const).map(([key, label]) => (
              <div key={key} className="flex items-center justify-between py-3"><dt className="text-sm text-body">{label}</dt><dd className="font-medium tabular-nums">{home.deals[key] ?? 0}</dd></div>
            ))}
          </dl>
        </Panel>
        <Panel title="Your Instagram profile" note={`@${home.handle}`} className="flex flex-col">
          <p className="px-5 text-sm text-body">Review the rates brands see and check how your recent posts are performing.</p>
          <div className="mt-auto flex flex-wrap gap-2 p-5">
            <Button asChild variant="outline"><Link href="/profile">Edit profile</Link></Button>
            <Button asChild><Link href="/report">View report</Link></Button>
          </div>
        </Panel>
      </div>
      <p className="text-small text-muted-foreground">
        {i.asked > 0 && `${count(i.asked, "brand")} asked us to add you. `}
        Brands&apos; names stay private until they send you an offer or you apply to them.
      </p>
    </>
  );
}
