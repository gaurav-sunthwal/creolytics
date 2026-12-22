"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { useState } from "react";
import { Maximize2, MessageCircle, Minus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const Inbox = dynamic(() => import("./inbox").then(m => m.Inbox), {
  loading: () => <p role="status" className="p-5 text-sm text-body">Opening messages…</p>,
});

export function ChatDock() {
  const [active, setActive] = useState<string>();
  const [open, setOpen] = useState(false);
  const unread = useQuery({ queryKey: ["inbox", "unread"], queryFn: () => api<{ count: number }>("/creator/inbox/unread"), staleTime: 0, refetchInterval: 30_000 });
  const count = unread.data?.count ?? 0;
  const href = active ? `/messages?deal=${encodeURIComponent(active)}` : "/messages";
  return <>
    <Button variant="ghost" size="icon" className="relative" aria-label={count ? `Messages, ${count} unread` : "Messages"} aria-expanded={open} onClick={() => setOpen(!open)}>
      <MessageCircle className="size-[19px]" />
      {count > 0 && <span className="absolute top-0.5 right-0.5 rounded-full bg-primary px-1.5 text-xs text-white">{count > 99 ? "99+" : count}</span>}
    </Button>
    {open && createPortal(<section aria-label="Floating messages" className="fixed inset-0 z-40 flex h-dvh min-h-0 flex-col overflow-hidden border bg-card shadow-float sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-104px))] sm:w-[400px] sm:rounded-2xl">
      <div className="flex shrink-0 items-center gap-1 border-b bg-primary py-1 pr-2 pl-4 text-white">
        <h2 className="mr-auto font-medium">Messages</h2>
        <Button asChild size="icon" variant="ghost" className="hover:bg-white/10"><Link aria-label="Open full inbox" href={href} onClick={() => setOpen(false)}><Maximize2 /></Link></Button>
        <Button size="icon" variant="ghost" className="hover:bg-white/10" aria-label="Minimize messages" onClick={() => setOpen(false)}><Minus /></Button>
        <Button size="icon" variant="ghost" className="hover:bg-white/10" aria-label="Close messages" onClick={() => { setOpen(false); setActive(undefined); }}><X /></Button>
      </div>
      <Inbox compact active={active} select={setActive} />
    </section>, document.body)}
  </>;
}
