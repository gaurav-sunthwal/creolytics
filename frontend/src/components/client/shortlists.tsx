"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ListChecks, MoreHorizontal, Pencil, Plus, Send, StickyNote, Trash2, X } from "lucide-react";
import { useSession } from "@/components/app-provider";
import { StatusChip } from "@/components/badges";
import { CreatorTable } from "@/components/client/creator-table";
import { NewListDialog, RequestDialog } from "@/components/client/dialogs";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { count, inr, isEstimate, when } from "@/lib/format";
import { shortlistService } from "@/lib/services/lists";
import { DEMO_CLIENT_ID } from "@/lib/store";
import { cn } from "@/lib/utils";

type List = Awaited<ReturnType<typeof shortlistService.all>>[number];

export function Shortlists() {
  const query = useQuery({ queryKey: ["lists"], queryFn: shortlistService.all });
  const credits = useSession()?.data.clients.find((c) => c.id === DEMO_CLIENT_ID)?.credits ?? 0;
  const selected = useSearchParams().get("list");
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader title="Shortlists" actions={<Button onClick={() => setCreating(true)}><Plus /> New shortlist</Button>}>
        Group creators by campaign, then request the approved list when your team agrees.
      </PageHeader>
      <Loaded query={query}>
        {(lists) => {
          const list = lists.find((l) => l.id === selected) ?? lists[0];
          if (!list) return <Panel><Empty icon={ListChecks} title="No shortlists yet" action={<Button onClick={() => setCreating(true)}>Create a shortlist</Button>}>Start one for your next campaign, then add creators from Discover.</Empty></Panel>;
          return (
            <div className="grid items-start gap-5 xl:grid-cols-[260px_1fr]">
              <ul className="flex gap-2 max-xl:-mx-1 max-xl:overflow-x-auto max-xl:p-1 xl:flex-col">
                {lists.map((l) => (
                  <li key={l.id} className="max-xl:w-60 max-xl:shrink-0">
                    <Link href={`/app/shortlists?list=${l.id}`} scroll={false} aria-current={l === list ? "true" : undefined} className={cn("focus-ring block rounded-2xl border bg-card p-4 transition-colors hover:border-border-strong", l === list && "border-primary hover:border-primary")}>
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="mt-2 flex min-h-6 items-center justify-between gap-2 text-small text-muted-foreground">{count(l.creatorIds.length, "creator")}{l.request && <StatusChip status={l.request.status} />}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <ListPanel key={list.id} list={list} credits={credits} />
            </div>
          );
        }}
      </Loaded>
      {creating && <NewListDialog onClose={() => setCreating(false)} />}
    </>
  );
}

function ListPanel({ list, credits }: { list: List; credits: number }) {
  const { unlock, unlockingId, openProfile, removeFromList, overlays } = useCreatorActions();
  const [dialog, setDialog] = useState<"request" | "rename" | "delete" | null>(null);
  const [noteFor, setNoteFor] = useState<string>();
  const remove = useAction(shortlistService.remove, () => `${list.name} deleted`);
  const { request } = list;
  const note = !request ? "Not requested yet. An admin checks each request."
    : request.status === "pending" ? `Sent ${when(request.at)}. The list can't change while our team checks it.`
    : request.status === "approved" ? `Approved ${when(request.decidedAt!)}.`
    : "Not approved. Change the list or your purpose, then send it again.";

  return (
    <Panel
      title={list.name} note={note}
      actions={
        <div className="flex items-center gap-2">
          {request?.status === "approved" && <Button asChild><Link href={`/app/requests?view=${request.id}`}>Open approved list</Link></Button>}
          {!list.locked && <Button onClick={() => setDialog("request")} disabled={!list.creators.length}><Send /> Request approved list</Button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label={`Options for ${list.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 p-1.5">
              <DropdownMenuItem className="py-2" onSelect={() => setDialog("rename")}><Pencil /> Rename</DropdownMenuItem>
              <DropdownMenuItem className="py-2" variant="destructive" disabled={request?.status === "pending"} onSelect={() => setDialog("delete")}><Trash2 /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      }
    >
      {request?.status === "rejected" && request.comment && <p className="border-t bg-destructive-soft px-5 py-3 text-small text-destructive"><span className="font-medium">Admin comment:</span> {request.comment}</p>}
      {list.creators.length ? (
        <div className="border-t">
          <CreatorTable
            creators={list.creators} onOpen={openProfile} onUnlock={unlock} unlockingId={unlockingId}
            actions={(c) => (
              <>
                <Button variant="ghost" size="icon-sm" className={cn(list.notes[c.id] && "text-primary")} aria-label={`${list.notes[c.id] ? "Edit" : "Add"} note for ${c.name}`} title={list.notes[c.id] || "Add a note"} onClick={() => setNoteFor(c.id)}><StickyNote /></Button>
                {!list.locked && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name} from ${list.name}`} title="Remove" onClick={() => removeFromList(list.id, c.id)}><X /></Button>}
              </>
            )}
          />
          <p className="flex justify-between border-t bg-subtle px-5 py-3.5 text-small font-medium">One video from each creator{list.creators.some((c) => !c.ratePerReel) && " who shared a rate"}{list.creators.some((c) => isEstimate(c)) && ", with some estimates"} <span className="font-mono text-sm">{inr(list.creators.reduce((sum, c) => sum + c.ratePerReel, 0))}</span></p>
        </div>
      ) : (
        <Empty icon={ListChecks} title="This shortlist is empty" action={<Button asChild variant="outline"><Link href="/app/discover">Open Discover</Link></Button>}>Tick creators in Discover, then choose Add to shortlist.</Empty>
      )}
      {overlays}
      {dialog === "request" && <RequestDialog list={list} credits={credits} onClose={() => setDialog(null)} />}
      {dialog === "rename" && <NewListDialog rename={list} onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <Dialog open onOpenChange={(o) => !o && setDialog(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Delete {list.name}?</DialogTitle><DialogDescription>The list and its notes are removed. Creators you unlocked stay unlocked.</DialogDescription></DialogHeader>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setDialog(null)}>Keep it</Button><Button variant="destructive" loading={remove.busy} onClick={() => remove.run([list.id], () => setDialog(null))}>Delete shortlist</Button></div>
          </DialogContent>
        </Dialog>
      )}
      {noteFor && <NoteDialog list={list} creatorId={noteFor} onClose={() => setNoteFor(undefined)} />}
    </Panel>
  );
}

function NoteDialog({ list, creatorId, onClose }: { list: List; creatorId: string; onClose: () => void }) {
  const [text, setText] = useState(list.notes[creatorId] ?? "");
  const save = useAction(shortlistService.note, () => "Note saved");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Note on {list.creators.find((c) => c.id === creatorId)?.name}</DialogTitle><DialogDescription>Only your team sees this.</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.run([list.id, creatorId, text.trim()], onClose); }}>
          <Field id="note" label="Note"><Textarea id="note" autoFocus maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about a three-reel package" /></Field>
          <div className="flex justify-end"><Button type="submit" loading={save.busy}>Save note</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
