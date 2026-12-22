"use client";

import { useInfiniteQuery, useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, LockKeyhole } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { Brief, DealThread } from "@/components/deal";
import { Loaded } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { price, type DealFull } from "@/lib/deals";
import { stage, type Thread } from "@/lib/inbox";
import { cn } from "@/lib/utils";
import { useDrafts } from "./chat-drafts";
import { useCreatorActions } from "./use-creator-actions";

const day = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export function ChatThread({ id, back }: { id: string; back: () => void }) {
  const queries = useQueryClient();
  const { openProfile, overlays } = useCreatorActions();
  const [details, setDetails] = useState(false);
  const [away, setAway] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const prior = useRef<number | null>(null);
  const thread = useInfiniteQuery({
    queryKey: ["inbox", "thread", id],
    queryFn: ({ pageParam }) => api<Thread>(`/inbox/${encodeURIComponent(id)}`, { query: { before: pageParam } }),
    initialPageParam: null as number | null,
    getNextPageParam: page => page.next,
    staleTime: 0, refetchOnWindowFocus: true, retry: 1,
  });
  const d = thread.data?.pages[0];
  const messages = thread.data?.pages.slice().reverse().flatMap(p => p.messages) ?? [];
  const latest = d?.messages.at(-1)?.id;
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
  const review = d.status === "offered" && d.turn === "brand";
  return <section aria-label={`Chat with ${d.creator.name}`} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
    <div className="flex shrink-0 items-center gap-2 border-b py-3 pr-3 pl-1 @min-[44rem]:gap-3 @min-[44rem]:px-5 @min-[44rem]:py-4">
      {backButton}
      <Avatar name={d.creator.name} src={d.creator.avatar} className="size-10" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold">
          <button className="focus-ring block w-full text-left hover:underline" title="View creator profile" onClick={() => openProfile(d.creator.id)}>
            <span className="block truncate">{d.creator.name}</span>
            <span className="block truncate text-sm font-normal text-body">{d.creator.handle}</span>
          </button>
        </h2>
      </div>
      <Button variant={review ? "default" : "outline"} size="sm" onClick={() => setDetails(true)}>{review ? "Review offer" : d.status === "posted" ? "Review post" : "Deal details"}</Button>
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b bg-subtle px-4 py-2.5 text-[13px] @min-[44rem]:px-5">
      <span className="max-w-full font-medium wrap-anywhere">{d.campaign.title}</span>
      <span className="text-body">{price(d)}</span>
      <span className="ml-auto font-medium text-primary" title={d.acceptedAt ? day.format(d.acceptedAt) : undefined}>
        {d.status === "agreed" ? (d.acceptedBy === "brand" ? "You accepted" : "Creator accepted") : stage(d)}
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
          const mine = m.by === "brand";
          const date = day.format(m.at);
          return <Fragment key={m.id}>
            {(!i || date !== day.format(messages[i-1].at)) && <p className="my-5 text-center text-xs font-medium text-muted-foreground">{date}</p>}
            {m.event && <p className="my-4 text-center text-[13px] text-body wrap-anywhere"><span className="font-medium">{mine ? "You" : d.creator.name}</span> · {m.event} · {time.format(m.at)}</p>}
            {m.text && <div className={cn("mt-3 flex items-end gap-2", mine && "justify-end")}>
              {!mine && <Avatar name={d.creator.name} src={d.creator.avatar} className="mb-5 size-7 text-[10px]" />}
              <div className="max-w-[80%] @min-[44rem]:max-w-[72%]">
                <p className={cn("rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap wrap-anywhere", mine ? "rounded-br-md bg-primary text-white" : "rounded-bl-md bg-muted")}>
                  <span className="sr-only">{mine ? "You" : d.creator.name} said </span>{m.text}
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
        {["declined","cancelled"].includes(d.status) ? "This conversation is closed." : "Review the offer to open this chat. You’ll see the credit cost before you decide."}
      </div>}
    {overlays}
    <Sheet open={details} onOpenChange={setDetails}>
      <SheetContent className="w-full! overflow-y-auto p-5 sm:max-w-xl!">
        <SheetHeader className="p-0 pr-8"><SheetTitle>{d.creator.name}</SheetTitle><SheetDescription>{d.campaign.title}</SheetDescription></SheetHeader>
        {details && <DealDetails id={id} />}
      </SheetContent>
    </Sheet>
  </section>;
}

function DealDetails({ id }: { id: string }) {
  const deal = useQuery({ queryKey: ["deal-summary", id], queryFn: () => api<DealFull & { cost: number }>(`/deals/${encodeURIComponent(id)}?summary=true`), staleTime: 0 });
  return <Loaded query={deal}>{d => <><DealThread deal={d} cost={d.cost} side="brand" /><Brief campaign={d.campaign} /></>}</Loaded>;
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

