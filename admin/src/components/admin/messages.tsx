"use client";

import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { Chip } from "@/components/badges";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { when } from "@/lib/format";
import { adminService, type Message } from "@/lib/services/admin";

/** What people sent from the website's contact and demo forms. */
export function Messages() {
  const query = useQuery({ queryKey: ["messages"], queryFn: adminService.messages });
  const done = useAction(adminService.messageDone, () => "Marked as answered");
  const row = (m: Message) => (
    <li key={m.id} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-72">
        <p className="flex flex-wrap items-center gap-2 font-medium">{m.name}{m.company && `, ${m.company}`} {m.kind === "demo" && <Chip tone="accent">Wants a demo</Chip>}</p>
        <p className="break-words text-small text-muted-foreground">{m.email}, {when(m.at)}</p>
        {m.wanted && <p className="mt-1.5">Asked for {m.wanted} IST</p>}
        {m.message && <p className="mt-1.5 break-words whitespace-pre-line text-body">{m.message}</p>}
      </div>
      <div className="flex gap-2">
        <Button asChild size="sm" variant="outline"><a href={`mailto:${encodeURIComponent(m.email)}`}>Reply by email</a></Button>
        {!m.done && <Button size="sm" disabled={done.busy} loading={done.busyWith?.[0] === m.id} onClick={() => done.run([m.id])}>Mark as answered</Button>}
      </div>
    </li>
  );
  return (
    <>
      <PageHeader title="Messages">Sent from the contact and demo forms on the website. No email is sent, so check here.</PageHeader>
      <Loaded query={query}>
        {(all) => {
          const waiting = all.filter((m) => !m.done), answered = all.filter((m) => m.done);
          return (
            <div className="space-y-5">
              <Panel title="Waiting for an answer">{waiting.length ? <ul className="divide-y border-t">{waiting.map(row)}</ul> : <Empty icon={Inbox} title="Nothing waiting" />}</Panel>
              {answered.length > 0 && <Panel title="Answered"><ul className="divide-y border-t">{answered.map(row)}</ul></Panel>}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
