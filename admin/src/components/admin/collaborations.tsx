"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Handshake } from "lucide-react";
import { Chip, type Tone } from "@/components/badges";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api, apiEnabled } from "@/lib/api";
import { count, day, num } from "@/lib/format";

type Joined = {
  uid: string; name: string; handle: string | null; email: string | null; followers: number | null; proof: "instagram" | "bio" | null; listing: "live" | "pending" | "changes" | "rejected" | "inactive" | "hidden" | null;
  problem: string | null; joinedAt: number; suspended: boolean;
};
type Posted = { id: string; title: string; brief: string; company: string; status: "open" | "private" | "closed" | "ended"; closedReason: string | null; applyBy: string; total: number };
type Reported = { id: string; campaign: string; company: string; handle: string; status: string; by: "brand" | "creator"; text: string; at: number };
type Overview = { deals: Partial<Record<string, number>>; creators: Joined[]; campaigns: Posted[]; reports: Reported[] };
type Message = { id: number; by: "brand" | "creator"; event: string | null; text: string; at: number };

const LISTING: Record<NonNullable<Joined["listing"]>, [string, Tone]> = { live: ["Live", "good"], pending: ["In Approvals", "warn"], changes: ["Asked for changes", "accent"], rejected: ["Rejected", "bad"], inactive: ["Inactive", "grey"], hidden: ["Hidden by them", "grey"] };
const CAMPAIGN: Record<Posted["status"], [string, Tone]> = { open: ["Open", "good"], private: ["Private", "accent"], closed: ["Closed", "grey"], ended: ["Ended", "grey"] };
const row = "flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4";

/** Creators who joined themselves, what brands ask for, and the deals someone reported. */
export function Collaborations() {
  const query = useQuery({ queryKey: ["collaborations"], queryFn: () => api<Overview>("/admin/collaborations"), enabled: apiEnabled });
  if (!apiEnabled) return <><PageHeader title="Collaborations" /><Panel><Empty icon={Handshake} title="Not in the demo">This page works only with the API.</Empty></Panel></>;
  return (
    <>
      <PageHeader title="Collaborations">Creators who joined themselves, and their work with brands.</PageHeader>
      <Loaded query={query}>{(d) => <Content d={d} />}</Loaded>
    </>
  );
}

function Content({ d }: { d: Overview }) {
  const [reading, setReading] = useState<Reported>();
  const [closing, setClosing] = useState<Posted>();
  const status = useAction((uid: string, suspended: boolean) => api<void>(`/admin/creator-accounts/${uid}/status`, { method: "POST", json: { suspended } }), (_, __, suspended) => (suspended ? "Login suspended" : "Login restored"));
  const n = (...keys: string[]) => keys.reduce((sum, k) => sum + (d.deals[k] ?? 0), 0);
  return (
    <>
      <Stats>
        <Stat label="Creators joined" value={d.creators.length} note={`${d.creators.filter((c) => c.listing === "live").length} live`} />
        <Stat label="Open campaigns" value={d.campaigns.filter((c) => c.status === "open").length} />
        <Stat label="Deals going on" value={n("agreed", "posted")} note={`${n("offered")} waiting for an answer`} />
        <Stat label="Deals done" value={n("done")} />
      </Stats>
      <div className="space-y-5">
        {d.reports.length > 0 && (
          <Panel title="Reported problems">
            <ul className="divide-y border-t">
              {d.reports.map((r) => (
                <li key={r.id} className={row}>
                  <div className="min-w-0 flex-1 basis-72"><p className="font-medium">{r.campaign}</p><p className="text-small text-muted-foreground">{r.company} and @{r.handle}. Reported by the {r.by}, {day(r.at)}</p><p className="mt-1.5 break-words">{r.text}</p></div>
                  <Button size="sm" onClick={() => setReading(r)}>Read and settle</Button>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Panel title="Creators who joined">
          {d.creators.length ? (
            <ul className="divide-y border-t">
              {d.creators.map((c) => (
                <li key={c.uid} className={row}>
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="truncate font-medium">{c.handle ? `@${c.handle}` : "No Instagram yet"}{c.name && <span className="font-normal text-body">, {c.name}</span>}</p>
                    <p className="truncate text-small text-muted-foreground">{[c.email ?? "Signs in with Instagram", c.followers && `${num(c.followers)} followers`, `joined ${day(c.joinedAt)}`].filter(Boolean).join(", ")}</p>
                    {c.problem && <p className="mt-1 text-small text-warning">{c.problem}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.suspended && <Chip tone="bad">Suspended</Chip>}
                    <Chip>{c.proof === "instagram" ? "Proved by Instagram" : c.proof === "bio" ? "Proved by bio code" : "Not proved"}</Chip>
                    {c.listing && <Chip tone={LISTING[c.listing][1]}>{LISTING[c.listing][0]}</Chip>}
                    <Button size="sm" variant="ghost" loading={status.busyWith?.[0] === c.uid} onClick={() => status.run([c.uid, !c.suspended])}>{c.suspended ? "Restore login" : "Suspend login"}</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <Empty icon={Handshake} title="Nobody has joined yet">Creators who sign up on the creators&apos; portal show up here.</Empty>}
        </Panel>
        <Panel title="Campaigns">
          {d.campaigns.length ? (
            <ul className="divide-y border-t">
              {d.campaigns.map((c) => (
                <li key={c.id} className={row}>
                  <details className="min-w-0 flex-1 basis-72"><summary className="focus-ring cursor-pointer rounded font-medium">{c.title}</summary><p className="mt-2 max-w-prose whitespace-pre-line break-words text-small text-body">{c.brief}</p>{c.closedReason && <p className="mt-2 text-small text-warning">Closed by us: {c.closedReason}</p>}</details>
                  <div className="flex flex-wrap items-center gap-3 text-small"><span className="text-body">{c.company}</span><span className="text-muted-foreground">{count(c.total, "creator")}, until {day(c.applyBy)}</span><Chip tone={CAMPAIGN[c.status][1]}>{CAMPAIGN[c.status][0]}</Chip>{c.status !== "closed" && <Button size="sm" variant="ghost" onClick={() => setClosing(c)}>Close</Button>}</div>
                </li>
              ))}
            </ul>
          ) : <Empty title="No campaigns yet">Brands post them from their Campaigns page.</Empty>}
        </Panel>
      </div>
      {reading && <Settle report={reading} onClose={() => setReading(undefined)} />}
      {closing && <CloseCampaign campaign={closing} onClose={() => setClosing(undefined)} />}
    </>
  );
}

function Settle({ report: r, onClose }: { report: Reported; onClose: () => void }) {
  const query = useQuery({ queryKey: ["deal-messages", r.id], queryFn: () => api<Message[]>(`/admin/deals/${r.id}/messages`) });
  const [note, setNote] = useState("");
  const settle = useAction(() => api<void>(`/admin/deals/${r.id}/settle`, { method: "POST", json: { note } }), () => "Report settled");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto *:min-w-0 sm:max-w-xl!">
        <DialogHeader><DialogTitle>{r.campaign}</DialogTitle><DialogDescription>{r.company} and @{r.handle}. The audit log shows that you read this.</DialogDescription></DialogHeader>
        <p className="rounded-xl bg-warning-soft px-4 py-3 break-words text-warning">The {r.by} says: {r.text}</p>
        <Loaded query={query}>
          {(rows) => <ol className="space-y-3 text-small">{rows.map((m) => <li key={m.id}><p className="font-medium">{m.by === "brand" ? r.company : `@${r.handle}`} <span className="font-normal text-muted-foreground">{[m.event, day(m.at)].filter(Boolean).join(", ")}</span></p>{m.text && <p className="whitespace-pre-line break-words text-body">{m.text}</p>}</li>)}</ol>}
        </Loaded>
        <form className="space-y-4 border-t pt-4" onSubmit={(e) => { e.preventDefault(); settle.run([], onClose); }}>
          <Field id="note" label="What you did about it" hint="Kept in the audit log. Write to both sides by email: they don't see this."><Textarea id="note" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={settle.busy}>Mark as settled</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CloseCampaign({ campaign, onClose }: { campaign: Posted; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const close = useAction(() => api<void>(`/admin/campaigns/${campaign.id}/close`, { method: "POST", json: { reason } }), () => "Campaign closed");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Close {campaign.title}?</DialogTitle><DialogDescription>Nobody new can apply, and {campaign.company} can&apos;t open it again. Deals they already have carry on.</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); close.run([], onClose); }}>
          <Field id="reason" label="Reason" hint="The brand sees this."><Input id="reason" required autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" variant="destructive" loading={close.busy}>Close campaign</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
