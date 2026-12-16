"use client";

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
          <p className="mt-2 text-body">Come back when this has changed and check again. You don&apos;t need to prove the account a second time. Questions: {site.supportEmail}</p>
          <Button className="mt-5" loading={recheck.busy} onClick={() => recheck.run([])}>Check again</Button>
        </Panel>
      </>
    );
  return (
    <>
      <PageHeader title={home.name ? `Hello, ${home.name.split(" ")[0]}` : `@${home.handle}`}>{home.state === "live" ? "Brands can find you in Discover." : undefined}</PageHeader>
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
  closed: ["This profile is closed", `Write to ${site.supportEmail} if you think this is a mistake.`],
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
        <Stat label="Brands that opened your contact" value={i.unlocked} note={`${i.unlockedThisMonth} in 30 days`} />
        <Stat label="Brands with you on a shortlist" value={i.shortlisted} note="Planning a campaign" />
        <Stat label="Campaigns that fit you" value={leads?.length ?? 0} note={leads?.length ? <Link href="/campaigns" className="focus-ring rounded text-primary underline underline-offset-4">See them</Link> : "We'll tell you about new ones"} />
        <Stat label="Your score" value={home.score ?? "None yet"} note={home.followers ? `${num(home.followers)} followers` : undefined} />
      </Stats>
      <p className="text-small text-muted-foreground">
        {i.asked > 0 && `${count(i.asked, "brand")} asked us to add you. `}
        Brands&apos; names stay private until they send you an offer or you apply to them.
      </p>
    </>
  );
}
