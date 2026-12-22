"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useInfiniteQuery, useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, LockKeyhole, MessagesSquare, Search } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { Channel } from "@/components/badges";
import { OfferReview } from "@/components/deal-view";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { price, standing, type Brand, type Campaign, type Deal, type Message, type Side } from "@/lib/deals";
import { ago } from "@/lib/format";
import type { Platform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { useDrafts } from "./chat-drafts";

// One inbox for every linked channel: each row names the brand, campaign, channel and fee so replies land in the right deal.
type Conversation = Pick<Deal, "id" | "price" | "turn" | "status"> & {
  brand: Pick<Brand, "name" | "type">; platform: Platform;
  campaign: Pick<Campaign, "id" | "title" | "pay" | "commission" | "deliverables" | "goLive">;
  canMessage: boolean; acceptedBy: Side | null; acceptedAt: number | null;
};
type Preview = Conversation & { unread: boolean; at: number; preview: string; by: Side; lastId: number };
type Thread = Conversation & { messages: Message[]; next: number | null };
type ListPage = { items: Preview[]; next: number | null };
type Activity = { count: number; latest: string | null; opened: string | null; current: string | null };

const views = [
  ["all", "All chats"], ["unread", "Unread"], ["review", "Needs your reply"],
  ["waiting", "Waiting for brand"], ["accepted", "Accepted"], ["closed", "Closed"],
] as const;
type View = typeof views[number][0];
const channels = [["all", "All channels"], ["instagram", "Instagram"], ["youtube", "YouTube"]] as const;
type ChannelFilter = typeof channels[number][0];
const selectClass = "h-11 min-w-0 rounded-lg border bg-card px-2 text-sm text-body focus-ring";
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
const qs = (params: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();
const yourTurn = (d: Pick<Conversation, "status" | "turn">) => d.status === "offered" && d.turn === "creator";

export function MessagesPage() {
  const params = useSearchParams();
  const router = useRouter();
  function select(id?: string) {
    const next = new URLSearchParams(params);
    if (id) next.set("deal", id);
    else next.delete("deal");
    router.replace(`/messages?${next}`, { scroll: false });
  }
  // Header 4rem and, below lg, the bottom bar 4rem plus the phone's safe area.
  return <div className="flex h-[calc(100dvh-8rem-env(safe-area-inset-bottom))] min-h-0 flex-col overflow-hidden bg-card sm:h-[calc(100dvh-10rem-env(safe-area-inset-bottom))] sm:rounded-2xl sm:border lg:h-[calc(100dvh-6rem)] xl:h-[calc(100dvh-7rem)]">
    <Inbox active={params.get("deal") || undefined} select={select} />
  </div>;
}

function useActivity(active?: string) {
  const queries = useQueryClient();
  const previous = useRef<{ id?: string; data: Activity } | null>(null);
  const { data, isError } = useQuery({
    queryKey: ["inbox", "activity", active],
    queryFn: () => api<Activity>(`/creator/inbox/activity?${qs({ active })}`),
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

export function Inbox({ active, select, compact }: { active?: string; select: (id?: string) => void; compact?: boolean }) {
  const [typing, setTyping] = useState("");
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const [channel, setChannel] = useState<ChannelFilter>("all");
  const { values } = useDrafts();
  const offline = useActivity(active);
  useEffect(() => {
    const timer = setTimeout(() => setQ(typing.trim()), 250);
    return () => clearTimeout(timer);
  }, [typing]);
  const list = useInfiniteQuery({
    queryKey: ["inbox", "list", q, view, channel],
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) => api<ListPage>(`/creator/inbox?${qs({ q, view, channel, before: pageParam })}`),
    getNextPageParam: last => last.next,
    staleTime: 0, refetchOnWindowFocus: true,
  });
  const rows = list.data?.pages.flatMap(page => page.items) ?? [];
  const filtered = !!(q || view !== "all" || channel !== "all");
  function clear() { setTyping(""); setQ(""); setView("all"); setChannel("all"); }

  return <div className="@container relative flex min-h-0 flex-1">
    {offline && <p role="alert" className="absolute inset-x-0 top-0 z-10 bg-warning-soft p-1 text-center text-sm text-warning">Updates paused. Reconnecting…</p>}
    <aside aria-label="Conversations" className={cn("flex min-h-0 w-full flex-col @min-[44rem]:w-[320px] @min-[44rem]:border-r @min-[60rem]:w-[360px]", active && "@max-[44rem]:hidden")}>
      <div className="space-y-2 border-b p-4 pt-3">
        <h1 className="display text-xl font-semibold">{compact ? "Inbox" : "Messages"}</h1>
        <label className="flex h-11 items-center gap-2 rounded-xl bg-muted px-3 focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-4 shrink-0 text-body" />
          <input type="search" aria-label="Search conversations" maxLength={100} className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Search brand or campaign" value={typing} onChange={e => setTyping(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Filter by status" className={selectClass} value={view} onChange={e => setView(e.target.value as View)}>
            {views.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select aria-label="Filter by channel" className={selectClass} value={channel} onChange={e => setChannel(e.target.value as ChannelFilter)}>
            {channels.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {list.isPending && <p role="status" className="p-5 text-sm text-body">Loading conversations…</p>}
        {list.error && <div role="alert" className="p-4 text-sm">{list.error.message} <Button variant="link" onClick={() => list.refetch()}>Retry</Button></div>}
        {list.isSuccess && !rows.length && <div className="space-y-2 p-6 text-center">
          <p className="font-medium">{filtered ? "No matching chats" : "No conversations yet"}</p>
          <p className="text-sm text-body">{filtered ? "Try a different name or filter." : "When a brand sends you an offer, or you apply to a campaign, the chat shows up here."}</p>
          {filtered ? <Button variant="outline" onClick={clear}>Clear filters</Button> : <Button asChild variant="outline"><Link href="/campaigns">Find campaigns</Link></Button>}
        </div>}
        {rows.map(r => {
          const draft = values[r.id];
          return <button key={r.id} aria-pressed={active === r.id} onClick={() => select(r.id)}
            className={cn("flex w-full items-center gap-3 border-b px-4 py-4 text-left outline-offset-[-3px] hover:bg-subtle", active === r.id && "bg-secondary shadow-[inset_3px_0_var(--primary)]")}>
            <Avatar className="size-11 text-sm" name={r.brand.name} />
            <span className="min-w-0 flex-1 space-y-1">
              <span className="flex items-center gap-2">
                <span className={cn("truncate font-medium", r.unread && "font-semibold")}>{r.brand.name}</span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">{ago(r.at)}</span>
                {r.unread && <span className="size-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Unread</span></span>}
              </span>
              <span className="flex items-center gap-1.5 text-xs text-body"><span className="truncate">{r.campaign.title}</span> · <span className="shrink-0">{price(r)}</span></span>
              <span className="flex items-center gap-1.5 text-xs"><Channel platform={r.platform} className="text-xs" /> · <span className={cn("shrink-0 text-body", yourTurn(r) && "font-semibold text-primary")}>{standing({ ...r, paidAt: null }, "creator").label}</span></span>
              <span className={cn("block truncate text-sm text-muted-foreground", r.unread && "font-medium text-foreground")}>{draft ? <><span className="font-medium text-primary">Draft · </span>{draft}</> : <>{r.by === "creator" && "You · "}{r.preview}</>}</span>
            </span>
          </button>;
        })}
        {list.hasNextPage && <Button className="w-full" variant="ghost" loading={list.isFetchingNextPage} onClick={() => list.fetchNextPage()}>Load more chats</Button>}
      </div>
    </aside>
    {active ? <ChatThread key={active} id={active} back={() => select()} /> :
      <section className="hidden min-w-0 flex-1 flex-col items-center justify-center gap-3 bg-subtle px-8 text-center @min-[44rem]:flex">
        <div className="mb-1 rounded-full bg-secondary p-5 text-primary"><MessagesSquare className="size-9" strokeWidth={1.5} /></div>
        <h2 className="display text-2xl font-semibold">Brand conversations</h2>
        <p className="max-w-xs text-[15px] text-body">Choose a chat to answer an offer, suggest your price or talk to a brand. Every linked channel is here.</p>
      </section>}
  </div>;
}

function ChatThread({ id, back }: { id: string; back: () => void }) {
  const queries = useQueryClient();
  const [details, setDetails] = useState(false);
  const [away, setAway] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const prior = useRef<number | null>(null);
  const thread = useInfiniteQuery({
    queryKey: ["inbox", "thread", id],
    queryFn: ({ pageParam }) => api<Thread>(`/creator/inbox/${encodeURIComponent(id)}?${qs({ before: pageParam })}`),
    initialPageParam: null as number | null,
    getNextPageParam: page => page.next,
    staleTime: 0, refetchOnWindowFocus: true, retry: 1,
  });
  const d = thread.data?.pages[0];
  const messages = thread.data?.pages.slice().reverse().flatMap(p => p.messages) ?? [];
  const latest = d?.messages.at(-1)?.id;
  // Opening a thread marks it read on the server; refresh the list and the badge.
  useEffect(() => {
    if (latest) {
      void queries.invalidateQueries({ queryKey: ["inbox", "list"] });
      void queries.invalidateQueries({ queryKey: ["inbox", "unread"] });
    }
  }, [queries, latest]);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    if (prior.current !== null && !thread.isFetchingNextPage) {
      el.scrollTop = el.scrollHeight - prior.current;
      prior.current = null;
    } else if (follow.current) el.scrollTop = el.scrollHeight;
  }, [latest, thread.isFetchingNextPage]);

  function bottom() {
    follow.current = true;
    setAway(false);
    if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }
  const backButton = <Button aria-label="Back to conversations" variant="ghost" size="icon" className="@min-[44rem]:hidden" onClick={back}><ArrowLeft className="size-5" /></Button>;
  if (!d) return <section className="flex min-w-0 flex-1 items-start gap-2 p-3">
    {backButton}<div className="p-2 text-sm text-body" role="status">{thread.error ? <>{thread.error.message}<Button variant="link" onClick={() => thread.refetch()}>Retry</Button></> : "Opening conversation…"}</div>
  </section>;
  const review = yourTurn(d);
  return <section aria-label={`Chat with ${d.brand.name}`} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
    <div className="flex shrink-0 items-center gap-2 border-b py-3 pr-3 pl-1 @min-[44rem]:gap-3 @min-[44rem]:px-5 @min-[44rem]:py-4">
      {backButton}
      <Avatar name={d.brand.name} className="size-10" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold">{d.brand.name}</h2>
        <Channel platform={d.platform} />
      </div>
      <Button variant={review ? "default" : "outline"} size="sm" onClick={() => setDetails(true)}>{review ? "Review offer" : "Deal details"}</Button>
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-subtle px-4 py-2.5 text-[13px] @min-[44rem]:px-5">
      <span className="max-w-full font-medium wrap-anywhere">{d.campaign.title}</span>
      <span className="text-body">{price(d)}</span>
      <span className="ml-auto font-medium text-primary" title={d.acceptedAt ? day.format(d.acceptedAt) : undefined}>
        {d.status === "agreed" ? (d.acceptedBy === "creator" ? "You accepted" : "Brand accepted") : standing({ ...d, paidAt: null }, "creator").label}
      </span>
    </div>
    {thread.error && <button className="bg-subtle p-2 text-sm text-primary" onClick={() => thread.refetch()}>Couldn’t refresh. Try again</button>}
    <div className="relative min-h-0 flex-1">
      <div ref={scroll} role="log" aria-label="Messages" onScroll={e => {
        const el = e.currentTarget;
        follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 48;
        setAway(!follow.current);
      }} className="h-full overflow-y-auto overscroll-contain px-4 pb-5 [overflow-anchor:none] @min-[44rem]:px-6">
        {thread.hasNextPage && <div className="mt-3 text-center"><Button size="sm" variant="outline" disabled={thread.isFetching} loading={thread.isFetchingNextPage} onClick={() => {
          const el = scroll.current;
          if (el) prior.current = el.scrollHeight - el.scrollTop;
          void thread.fetchNextPage();
        }}>Earlier messages</Button></div>}
        {messages.map((m, i) => {
          const mine = m.by === "creator";
          const date = day.format(m.at);
          return <Fragment key={m.id}>
            {(!i || date !== day.format(messages[i - 1].at)) && <p className="my-5 text-center text-xs font-medium text-muted-foreground">{date}</p>}
            {m.event && <p className="my-4 text-center text-[13px] text-body wrap-anywhere"><span className="font-medium">{mine ? "You" : d.brand.name}</span> · {m.event} · {time.format(m.at)}</p>}
            {m.text && <div className={cn("mt-3 flex items-end gap-2", mine && "justify-end")}>
              {!mine && <Avatar name={d.brand.name} className="mb-5 size-7 text-[10px]" />}
              <div className="max-w-[80%] @min-[44rem]:max-w-[72%]">
                <p className={cn("rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap wrap-anywhere", mine ? "rounded-br-md bg-primary text-white" : "rounded-bl-md bg-muted")}>
                  <span className="sr-only">{mine ? "You" : d.brand.name} said </span>{m.text}
                </p>
                <p className={cn("mt-1 px-1 text-xs text-muted-foreground", mine && "text-right")}>{time.format(m.at)}</p>
              </div>
            </div>}
          </Fragment>;
        })}
      </div>
      {away && <Button className="absolute right-4 bottom-3 shadow-float" variant="outline" size="icon" aria-label="Jump to latest message" onClick={bottom}><ArrowDown /></Button>}
    </div>
    {d.canMessage ? <Composer id={id} onSend={bottom} /> :
      <div className="flex items-center gap-3 border-t p-4 text-sm text-body"><LockKeyhole className="size-4 shrink-0" />
        {["declined", "cancelled"].includes(d.status) ? "This conversation is closed." : "Messages open once the deal moves on. Use Review offer to answer."}
      </div>}
    <Sheet open={details} onOpenChange={setDetails}>
      <SheetContent className="w-full! overflow-y-auto p-5 sm:max-w-xl!">
        <SheetHeader className="p-0 pr-8"><SheetTitle>{d.brand.name}</SheetTitle><SheetDescription>{d.campaign.title}</SheetDescription></SheetHeader>
        {details && <OfferReview id={id} />}
      </SheetContent>
    </Sheet>
  </section>;
}

function Composer({ id, onSend }: { id: string; onSend: () => void }) {
  const { values, save } = useDrafts();
  const text = values[id] || "";
  const queries = useQueryClient();
  const pending = useIsMutating({ mutationKey: ["chat-send", id] }) > 0;
  const send = useMutation({
    mutationKey: ["chat-send", id],
    mutationFn: (message: string) => api<void>(`/deals/${encodeURIComponent(id)}`, { method: "POST", json: { action: "message", text: message } }),
    onSuccess: () => {
      save(id, "");
      void queries.invalidateQueries({ queryKey: ["inbox"] });
      void queries.invalidateQueries({ queryKey: ["deal", id] });
      onSend();
    },
    onError: error => toast.error(error.message),
  });
  function submit() {
    if (text.trim() && !pending) send.mutate(text.trim());
  }
  return <form className="shrink-0 p-3 pt-1 @min-[44rem]:p-5 @min-[44rem]:pt-1" onSubmit={e => { e.preventDefault(); submit(); }}>
    <div className="flex items-end gap-2 rounded-3xl border border-border-strong bg-card p-1.5 pl-4 focus-within:ring-2 focus-within:ring-ring">
      <textarea aria-label="Message" placeholder="Write a message…" maxLength={2000} rows={1} readOnly={pending}
        className="max-h-32 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 outline-none [field-sizing:content]"
        value={text} onChange={e => save(id, e.target.value)} onKeyDown={e => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
        }} />
      <Button type="submit" size="icon" aria-label="Send message" disabled={!text.trim()} loading={pending}><ArrowUp className="size-5" /></Button>
    </div>
    {text.length > 1800 && <p className="mt-1 text-right text-xs text-body">{text.length} / 2000</p>}
  </form>;
}
