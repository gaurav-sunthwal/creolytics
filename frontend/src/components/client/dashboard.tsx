"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AtSign, Bookmark, ChevronRight, LockOpen, MessageSquare, Search, Send } from "lucide-react";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { Bands, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { count } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import { useCampaigns } from "./use-campaigns";
import { DashboardCreators } from "./dashboard-creators";
import { useCreatorActions } from "./use-creator-actions";

type Dashboard = Awaited<ReturnType<typeof creatorService.dashboard>>;

function Activity({ unlockedThisMonth, lists, pending }: Dashboard) {
  const links = [
    { href: "/app/shortlists", icon: Bookmark, title: count(lists, "shortlist"), note: lists ? "Review saved creators" : "Start a shortlist" },
    { href: "/app/unlocked", icon: LockOpen, title: count(unlockedThisMonth, "unlock"), note: "In the last 30 days" },
    { href: "/app/requests", icon: Send, title: count(pending, "pending request"), note: "Track list approvals" },
  ];
  return (
    <nav aria-label="Workspace activity" className="grid divide-y overflow-hidden rounded-2xl border bg-subtle @2xl:grid-cols-3 @2xl:divide-x @2xl:divide-y-0">
      {links.map(({ href, icon: Icon, title, note }) => (
        <Link key={href} href={href} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset @2xl:py-5 @4xl:px-6">
          <Icon size={19} strokeWidth={1.75} className="shrink-0 text-primary" />
          <span className="text-sm font-medium @4xl:text-base">{title}<span className="block text-small font-normal text-body">{note}</span></span>
          <ChevronRight size={16} className="ml-auto text-muted-foreground group-hover:text-primary" />
        </Link>
      ))}
    </nav>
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

/** Where every deal in a running campaign stands. Nothing to show until the first offer. */
function Deals() {
  const { data } = useCampaigns();
  const running = data?.filter(c => c.status === "open" || c.status === "private") ?? [];
  const at = (stage: "offered" | "agreed" | "posted" | "done") => running.reduce((n, c) => n + (c.deals[stage] ?? 0), 0);
  const parts = [{ label: "In talks", value: at("offered") }, { label: "Agreed", value: at("agreed") }, { label: "Posted", value: at("posted") }, { label: "Done", value: at("done") }];
  if (!parts.some(p => p.value)) return null;
  return (
    <Panel title="Deals in running campaigns" note={count(running.length, "campaign")} actions={<Link href="/app/campaigns" className="focus-ring rounded text-small font-medium text-primary underline-offset-4 hover:underline">All campaigns</Link>}>
      <div className="px-5 pt-1 pb-6"><Bands parts={parts} /></div>
    </Panel>
  );
}

export function ClientDashboard() {
  const query = useQuery({ queryKey: ["client-dashboard"], queryFn: creatorService.dashboard });
  const actions = useCreatorActions();
  const [lookup, setLookup] = useState(false);
  return <>
    <PageHeader title="Dashboard" actions={<>
      <Button variant="outline" onClick={() => setLookup(true)}><AtSign /> Look up</Button>
      <Button asChild><Link href="/app/discover"><Search /> Find creators</Link></Button>
    </>}>
      {query.data ? <>{query.data.client.company} on the {query.data.client.plan} plan. <Link href="/app/plan" className="focus-ring font-medium text-primary underline underline-offset-4">Plan a campaign</Link></> : null}
    </PageHeader>
    <div className="@container grid min-w-0 gap-5">
      <Replies />
      <Deals />
      <Loaded query={query}>{data => <>
        <Activity {...data} />
        <DashboardCreators fresh={data.fresh} rising={data.rising} actions={actions} />
      </>}</Loaded>
    </div>
    <Dialog open={lookup} onOpenChange={setLookup}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader><DialogTitle>Look up a profile</DialogTitle><DialogDescription>Check public metrics with a handle or profile link.</DialogDescription></DialogHeader>
        <ProfileSearch base="/app/lookup" />
      </DialogContent>
    </Dialog>
    {actions.overlays}
  </>;
}
