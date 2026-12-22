"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Mail, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { count } from "@/lib/format";
import { draftLink, type Preview } from "@/lib/inbox";
import { creatorService } from "@/lib/services/creators";

export function BatchMessage({ picked, done, refresh }: { picked: Preview[]; done: () => void; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(false);
  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState("");
  const [prepared, setPrepared] = useState<string[]>([]);
  const queries = useQueryClient();
  const send = useAction(
    () => api<{ sent: number }>("/inbox/send", { method: "POST", json: { recipients: picked.map(({ id, lastId }) => ({ id, lastId })), text } }),
    result => `Sent ${count(result.sent, "private message")}`,
  );
  const title = picked[0]?.campaign.title || "";
  const available = picked.filter(r => r.hasEmail).length;
  const valid = !!text.trim() && (!email || !!subject.trim());
  async function prepare(row: Preview) {
    setBusy(row.id);
    try {
      const { value } = await creatorService.contact(row.creator.id, "email");
      window.location.assign(draftLink(value, subject.trim(), text.trim()));
      setPrepared(ids => [...ids, row.id]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn’t open this draft.");
    } finally {
      setBusy("");
    }
  }
  return <Dialog open={open && picked.length > 0} onOpenChange={value => { if (!send.busy && !busy) setOpen(value); }}>
    <Button disabled={!picked.length} onClick={() => { refresh(); setOpen(true); setSubject(title); }}>Compose ({picked.length})</Button>
    <DialogContent className="max-h-[92dvh] overflow-y-auto *:min-w-0">
      <DialogHeader>
        <DialogTitle>Message {count(picked.length, "creator")}</DialogTitle>
        <DialogDescription className="wrap-anywhere">{title} · Each conversation stays private.</DialogDescription>
      </DialogHeader>
      <div className="flex gap-1 rounded-full bg-muted p-1">
        <Button className="flex-1" variant={email ? "ghost" : "default"} aria-pressed={!email} disabled={!!busy} onClick={() => setEmail(false)}>Chat</Button>
        <Button className="flex-1" variant={email ? "default" : "ghost"} aria-pressed={email} disabled={send.busy} onClick={() => setEmail(true)}><Mail />Email drafts</Button>
      </div>
      {email && <>
        <p className="text-sm text-body">{available} of {picked.length} have email. Open each draft separately in your mail app to review and send. Creolytics does not send email.</p>
        <label className="grid gap-1 text-sm font-medium">Subject<Input maxLength={150} value={subject} disabled={!!busy} onChange={e => { setSubject(e.target.value); setPrepared([]); }} /></label>
      </>}
      <label className="grid gap-1 text-sm font-medium">Message
        <Textarea value={text} disabled={send.busy || !!busy} onChange={e => { setText(e.target.value); setPrepared([]); }} rows={4} maxLength={2000} placeholder="Write your follow-up…" className="max-h-44 font-normal" />
      </label>
      <div>
        <h3 className="mb-2 text-sm font-medium">Review recipients</h3>
        <ul className="max-h-[25dvh] divide-y overflow-y-auto overscroll-contain rounded-xl border px-3">
          {picked.map(row => <li key={row.id} className="flex items-center gap-2 py-2 text-sm">
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{row.creator.name}</p>
              <p className="truncate text-small text-body">{email ? row.creator.handle : row.preview}</p>
            </div>
            {email && (row.hasEmail ? <Button variant="outline" size="sm" disabled={!!busy || !valid} loading={busy === row.id} onClick={() => prepare(row)}>{prepared.includes(row.id) ? "Open again" : "Open draft"}</Button> : <span className="text-body">No email</span>)}
          </li>)}
        </ul>
      </div>
      {email ? <Button disabled={!!busy} onClick={done}>Done</Button> :
        <Button loading={send.busy} disabled={!valid} onClick={() => send.run([], done, () => {
          void queries.invalidateQueries({ queryKey: ["inbox"] });
          setOpen(false);
        })}><Send />Send {count(picked.length, "private message")}</Button>}
    </DialogContent>
  </Dialog>;
}

