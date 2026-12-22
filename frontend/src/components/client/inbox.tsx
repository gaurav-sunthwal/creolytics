"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ListChecks, MessagesSquare, Search, SquarePen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { ago } from "@/lib/format";
import { stage, views, type Preview, type View } from "@/lib/inbox";
import { cn } from "@/lib/utils";
import { BatchMessage } from "./batch-message";
import { BulkOffer } from "./bulk-offer";
import { useDrafts } from "./chat-drafts";
import { ChatThread } from "./chat-thread";
import { useCampaigns } from "./use-campaigns";

type ListPage = { items: Preview[]; next: number | null };
type Props = { active?: string; select: (id?: string) => void; compact?: boolean; initialCampaign?: string; initialView?: View };
const selectClass = "h-11 min-w-0 rounded-lg border bg-card px-2 text-sm text-body focus-ring";

export function MessagesPage() {
  const params = useSearchParams();
  const router = useRouter();
  const campaign = params.get("campaign") || "";
  const initialView = views.find(([id]) => id === params.get("view"))?.[0] ?? "all";
  function select(id?: string) {
    const next = new URLSearchParams(params);
    if (id) next.set("deal", id);
    else next.delete("deal");
    router.replace(`/app/messages?${next}`, { scroll: false });
  }
  return <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden bg-card sm:h-[calc(100dvh-6rem)] sm:rounded-2xl sm:border xl:h-[calc(100dvh-7rem)]">
    <Inbox key={campaign + initialView} initialView={initialView} active={params.get("deal") || undefined} select={select} initialCampaign={campaign} />
  </div>;
}

type Activity = { count: number; latest: string | null; opened: string | null; current: string | null };

function useActivity(active?: string) {
  const queries = useQueryClient();
  const previous = useRef<{ id?: string; data: Activity } | null>(null);
  const { data, isError } = useQuery({
    queryKey: ["inbox", "activity", active],
    queryFn: () => api<Activity>("/inbox/activity", { query: { active } }),
    staleTime: 0, refetchInterval: active ? 7000 : 15000, refetchOnWindowFocus: true,
  });
  useEffect(() => {
    if (!data) return;
    const last = previous.current;
    previous.current = { id: active, data };
    if (!last) return;
    if (last.data.latest !== data.latest || last.data.count !== data.count || last.data.opened !== data.opened) {
      void queries.invalidateQueries({ queryKey: ["inbox", "list"] });
      void queries.invalidateQueries({ queryKey: ["inbox", "unread"] });
    }
    if (active && last.id === active && last.data.current !== data.current) {
      void queries.invalidateQueries({ queryKey: ["inbox", "thread", active] });
      void queries.invalidateQueries({ queryKey: ["deal-summary", active] });
    }
  }, [active, data, queries]);
  return isError;
}

export function Inbox({ active, select, compact, initialCampaign = "", initialView = "all" }: Props) {
  const [typing, setTyping] = useState("");
  const [q, setQ] = useState("");
  const [campaign, setCampaign] = useState(initialCampaign);
  const [view, setView] = useState<View>(initialView);
  const [writing, setWriting] = useState(false);
  const [picked, setPicked] = useState<Preview[] | null>(null);
  const { values } = useDrafts();
  const offline = useActivity(active);
  const campaigns = useCampaigns();
  useEffect(() => {
    const timer = setTimeout(() => setQ(typing.trim()), 250);
    return () => clearTimeout(timer);
  }, [typing]);
  const list = useInfiniteQuery({
    queryKey: ["inbox", "list", q, campaign, view],
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) => api<ListPage>("/inbox", { query: { q, campaign, view, before: pageParam } }),
    getNextPageParam: last => last.next,
    staleTime: 0, refetchOnWindowFocus: true,
  });
  const rows = list.data?.pages.flatMap(page => page.items) ?? [];
  const eligible = (r: Preview) => r.canMessage && (!picked?.length || r.campaign.id === picked[0].campaign.id);
  const filtered = !!(q || campaign || view !== "all");
  function start() { setWriting(true); }
  function clear() { setCampaign(""); setTyping(""); setQ(""); setView("all"); setPicked(null); }

  return <div className="@container relative flex min-h-0 flex-1">
    {offline && <p role="alert" className="absolute inset-x-0 top-0 z-10 bg-warning-soft p-1 text-center text-sm text-warning">Updates paused. Reconnecting…</p>}
    <aside aria-label="Conversations" className={cn("flex min-h-0 w-full flex-col @min-[44rem]:w-[320px] @min-[44rem]:border-r @min-[60rem]:w-[360px]", active && "@max-[44rem]:hidden")}>
      <div className="space-y-2 border-b p-4 pt-3">
        <div className="flex items-center gap-1">
          <h1 className="display mr-auto text-xl font-semibold">{picked ? "Select chats" : compact ? "Inbox" : "Messages"}</h1>
          <Button variant="ghost" size="sm" onClick={() => setPicked(picked ? null : [])}>{!picked && <ListChecks />}{picked ? "Cancel" : "Select"}</Button>
          {!picked && <Button aria-label="New conversation" title="New conversation" size="icon" onClick={start}><SquarePen className="size-[18px]" /></Button>}
        </div>
        <label className="flex h-11 items-center gap-2 rounded-xl bg-muted px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-4 shrink-0 text-body" />
          <input type="search" aria-label="Search conversations" maxLength={100} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Search creator or campaign" value={typing} onChange={e => setTyping(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Filter by status" className={selectClass} value={view} onChange={e => setView(e.target.value as View)}>
            {views.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select aria-label="Filter by campaign" className={selectClass} value={campaign} onChange={e => { setCampaign(e.target.value); if (picked) setPicked([]); }}>
            <option value="">All campaigns</option>
            {campaign && !campaigns.data?.some(c => c.id === campaign) && <option value={campaign}>This campaign</option>}
            {campaigns.data?.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
        {picked && <p className="text-small text-body">Choose up to 50 unlocked chats from one campaign. Each creator gets a private message.</p>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" key={JSON.stringify([q,campaign,view])}>
        {list.isPending && <p role="status" className="p-5 text-sm text-body">Loading conversations…</p>}
        {list.error && <div role="alert" className="p-4 text-sm">{list.error.message} <Button variant="link" onClick={() => list.refetch()}>Retry</Button></div>}
        {list.isSuccess && !rows.length && <div className="space-y-2 p-6 text-center">
          <p className="font-medium">{filtered ? "No matching chats" : "No conversations yet"}</p>
          <p className="text-sm text-body">{!filtered ? "Send an offer or wait for creators to apply." : view === "unread" ? "No unread conversations here." : "Try a different name or filter."}</p>
          <Button variant="outline" onClick={filtered ? clear : start}>{filtered ? "Clear filters" : "Start a conversation"}</Button>
        </div>}
        {rows.map(r => {
          const checked = picked?.some(x => x.id === r.id);
          const disabled = !!picked && (!eligible(r) || (!checked && picked.length >= 50));
          const draft = values[r.id];
          return <button key={r.id} disabled={disabled} aria-pressed={picked ? checked : active === r.id}
            onClick={() => picked ? setPicked(checked ? picked.filter(x => x.id !== r.id) : [...picked, r]) : select(r.id)}
            className={cn("flex w-full items-center gap-3 border-b px-4 py-4 text-left outline-offset-[-3px] hover:bg-subtle disabled:opacity-50", (picked ? checked : active === r.id) && "bg-secondary shadow-[inset_3px_0_var(--primary)]")}>
            {picked ? <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border border-border-strong", checked && "bg-primary text-white")}>{checked && <Check className="size-4" />}</span>
              : <Avatar className="size-11 text-sm" name={r.creator.name} src={r.creator.avatar} />}
            <span className="min-w-0 flex-1 space-y-1">
              <span className="flex items-center gap-2">
                <span className={cn("truncate font-medium", r.unread && "font-semibold")}>{r.creator.name}</span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">{ago(r.at)}</span>
                {r.unread && <span className="size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Unread</span></span>}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-body"><span className="truncate">{r.campaign.title}</span> · <span className={cn("shrink-0", (r.status === "agreed" || (r.status === "offered" && r.turn === "brand")) && "font-semibold text-primary")}>{stage(r)}</span></span>
              <span className={cn("block truncate text-sm text-muted-foreground", r.unread && "font-medium text-foreground")}>{draft ? <><span className="font-medium text-primary">Draft · </span>{draft}</> : <>{r.by === "brand" && "You · "}{r.preview}</>}</span>
            </span>
          </button>;
        })}
        {list.hasNextPage && <Button className="w-full" variant="ghost" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Load more chats</Button>}
      </div>
      {picked && <div className="flex items-center justify-between gap-2 border-t p-3">
        <Button variant="ghost" size="sm" disabled={!picked.length && !rows.some(eligible)} onClick={() => {
          const first = rows.find(eligible);
          setPicked(picked.length ? [] : rows.filter(r => eligible(r) && r.campaign.id === first?.campaign.id).slice(0, 50));
        }}>{picked.length ? "Clear selection" : "Select first campaign"}</Button>
        <BatchMessage key={picked[0]?.campaign.id} picked={picked} refresh={() => setPicked(picked.map(r => rows.find(x => x.id === r.id) ?? r).filter(eligible))} done={() => setPicked(null)} />
      </div>}
    </aside>
    {active ? <ChatThread key={active} id={active} back={() => select()} /> :
      <section className="hidden min-w-0 flex-1 flex-col items-center justify-center gap-3 bg-subtle px-8 text-center @min-[44rem]:flex">
        <div className="mb-1 rounded-full bg-secondary p-5 text-primary"><MessagesSquare className="size-9" strokeWidth={1.5} /></div>
        <h2 className="display text-2xl font-semibold">Creator conversations</h2>
        <p className="max-w-xs text-[15px] text-body">Choose a chat to review an offer, agree on a price or follow up with a creator.</p>
        <Button className="mt-2" onClick={start}><SquarePen />New conversation</Button>
      </section>}
    <Dialog open={writing} onOpenChange={setWriting}>
      <DialogContent>
        <DialogHeader><DialogTitle>New conversation</DialogTitle>
          <DialogDescription>Start with an offer. Each creator has a private chat for each campaign.</DialogDescription>
        </DialogHeader>
        <Button asChild onClick={() => setWriting(false)}><Link href="/app/discover?joined=1">Find a creator</Link></Button>
        <NewOffers current={campaign} />
      </DialogContent>
    </Dialog>
  </div>;
}

function NewOffers({ current }: { current: string }) {
  const campaigns = useCampaigns();
  const available = campaigns.data?.filter(c => ["open", "private"].includes(c.status));
  const [id, setId] = useState(current);
  const selected = available?.find(c => c.id === id) ?? available?.[0];
  return <div className="grid min-w-0 gap-3 border-t pt-4">
    {selected && <>
      <label className="grid min-w-0 gap-2 text-sm font-medium">Start several chats at once
        <select className={selectClass} value={selected.id} onChange={e => setId(e.target.value)}>
          {available?.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <BulkOffer campaign={selected} />
    </>}
    <Button asChild variant="link"><Link href="/app/campaigns?id=new">Create a campaign</Link></Button>
  </div>;
}

