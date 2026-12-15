"use client";

import { useState } from "react";
import { CircleCheck, Eye, TriangleAlert } from "lucide-react";
import { Chip } from "@/components/badges";
import { Field } from "@/components/field";
import { Empty, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { ago, day, num, pct } from "@/lib/format";
import { portalService, REJECT_REASONS, type QueuedEntry } from "@/lib/services/portal";
import { CONTACT_TYPES } from "@/types/portal";

/** Fields the reviewer can comment on when sending an entry back. Keys match what the analyst's form shows. */
const COMMENTABLE: [string, string][] = [["instagram_url", "Instagram link"], ["niches", "Niches"], ["city", "City"], ["consent", "Consent"], ...CONTACT_TYPES.map((t): [string, string] => [`contacts.${t}`, t.replace("_", " ")])];

export function EntryReviewQueue({ rows }: { rows: QueuedEntry[] }) {
  const [open, setOpen] = useState<QueuedEntry>();
  const mark = useAction(portalService.open);
  const start = (e: QueuedEntry) => { setOpen(e); if (e.status === "pending") mark.run([e.id]); };
  return (
    <Panel>
      {rows.length ? (
        <ul className="divide-y">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
              <span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">@{c.handle}</span><span className="block truncate text-small text-muted-foreground">{c.niches.join(", ")}, {c.city}</span></span>
              <span className="flex flex-wrap gap-1.5">
                {c.status === "review" && <Chip tone="accent">In review</Chip>}
                {c.duplicateWarning && <Chip tone="bad" icon={TriangleAlert}>Possible duplicate</Chip>}
                {c.flags.length > 0 && <Chip tone="warn" icon={TriangleAlert}>{c.flags.length} flag{c.flags.length > 1 ? "s" : ""}</Chip>}
              </span>
              <span className="w-32 text-small text-muted-foreground">{c.verifiedBy}<span className="block">{ago(c.addedAt)}</span></span>
              <Button size="sm" onClick={() => start(c)}>Review</Button>
            </li>
          ))}
        </ul>
      ) : <Empty icon={CircleCheck} title="No entries waiting">Submitted entries appear here, oldest first.</Empty>}
      {open && <ReviewEntry e={open} onClose={() => setOpen(undefined)} />}
    </Panel>
  );
}

function ReviewEntry({ e, onClose }: { e: QueuedEntry; onClose: () => void }) {
  const [revealed, setRevealed] = useState<Awaited<ReturnType<typeof portalService.reveal>>>();
  const [mode, setMode] = useState<"approve" | "changes" | "reject">("approve");
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const reveal = useAction(portalService.reveal, () => ({ title: "Contacts shown", description: "This reveal is in the audit log." }));
  const review = useAction(portalService.review, (_, __, d) => (d === "approve" ? `@${e.handle} is live` : d === "changes" ? `Sent back to ${e.verifiedBy}` : `@${e.handle} rejected`));
  const decide = () => review.run([e.id, mode, comment, mode === "reject" ? reason : undefined, mode === "changes" ? fields : undefined], onClose);
  const ready = mode === "approve" || (mode === "reject" ? !!reason : !!(comment.trim() || Object.values(fields).some((v) => v.trim())));
  const rows: [string, React.ReactNode][] = [
    ["Name", e.name], ["Niches", `${e.niches.join(", ")}${e.subNiche ? ` / ${e.subNiche}` : ""}`], ["Content", e.contentTypes.join(", ")], ["Languages", e.languages.join(", ")],
    ["Location", [e.city, e.state].filter(Boolean).join(", ")], ["Gender", e.gender], ["YouTube", e.youtubeUrl], ["Payment", e.paymentTypes.join(", ")],
    ["Rate card", Object.entries(e.rateCard).map(([k, r]) => `${k} ₹${r.min ?? "?"}–${r.max ?? "?"}`).join(", ")], ["Collaborations", e.collabs.map((c) => c.brand).join(", ")],
    ["Consent", e.consent ? `${e.consent.given ? "Yes" : "No"}${e.consent.date ? `, ${day(e.consent.date)}` : ""}${e.consent.method ? `, ${e.consent.method}` : ""}` : "Not answered"],
    ["Followers", e.statsUnavailable ? "Unavailable" : num(e.followers)], ["Engagement", e.statsUnavailable ? "Unavailable" : pct(e.engagementRate)], ["Avg views", e.statsUnavailable ? "Unavailable" : num(e.avgReelViews)],
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>@{e.handle}</DialogTitle><DialogDescription>Added by {e.verifiedBy}, {ago(e.addedAt).toLowerCase()}</DialogDescription></DialogHeader>
        {(e.duplicateWarning || e.flags.length > 0) && (
          <ul className="space-y-1.5 rounded-lg bg-warning-soft p-3.5 text-small text-warning">
            {e.duplicateWarning && <li>Another record shares this handle or a contact.</li>}
            {e.flags.map((f) => <li key={f}>{f}</li>)}
          </ul>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-subtle p-4 sm:grid-cols-3">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 text-sm">{v || "—"}</dd></div>)}</dl>
        <div className="rounded-lg border p-4">
          <div className="mb-3 flex items-center justify-between gap-3"><p className="font-medium">Contacts</p>{!revealed && <Button size="sm" variant="outline" loading={reveal.busy} onClick={() => reveal.run([e.id], setRevealed)}><Eye /> Reveal (logged)</Button>}</div>
          <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {CONTACT_TYPES.filter((t) => e.contacts[t]).map((t) => (
              <div key={t}><dt className="text-xs text-muted-foreground">{t.replace("_", " ")}{revealed?.sources[t] ? ` · ${revealed.sources[t]}` : ""}</dt><dd className="font-mono text-sm select-all">{revealed?.contacts[t] ?? e.contacts[t]}</dd></div>
            ))}
          </dl>
          {e.notes && <p className="mt-3 text-small text-body"><span className="font-medium text-foreground">Analyst notes:</span> {e.notes}</p>}
        </div>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Decision</legend>
          {(["approve", "changes", "reject"] as const).map((m) => (
            <label key={m} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-secondary">
              <input type="radio" name="decision" className="accent-primary" checked={mode === m} onChange={() => setMode(m)} /> {m === "approve" ? "Approve" : m === "changes" ? "Send back" : "Reject"}
            </label>
          ))}
        </fieldset>
        {mode === "changes" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {COMMENTABLE.map(([k, label]) => <Field key={k} id={`fc-${k}`} label={label}><Input id={`fc-${k}`} placeholder="What to fix" value={fields[k] ?? ""} onChange={(ev) => setFields({ ...fields, [k]: ev.target.value })} /></Field>)}
          </div>
        )}
        {mode === "reject" && (
          <Field id="reason" label="Reason">
            <select id="reason" className="focus-ring h-10 w-full rounded-lg border bg-card px-3 text-sm" value={reason} onChange={(ev) => setReason(ev.target.value)}>
              <option value="">Choose a reason</option>{REJECT_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
        )}
        <Field id="comment" label={mode === "approve" ? "Note (optional)" : "Comment for the analyst"}><Textarea id="comment" value={comment} onChange={(ev) => setComment(ev.target.value)} /></Field>
        <p className="text-small text-muted-foreground">To change a field before approving, edit it in Creators, then approve here.</p>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!ready} loading={review.busy} onClick={decide}>{mode === "approve" ? "Approve" : mode === "changes" ? "Send back" : "Reject"}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

export function CorrectionQueue({ rows }: { rows: Awaited<ReturnType<typeof portalService.corrections>> }) {
  const [comments, setComments] = useState<Record<string, string>>({});
  const decide = useAction(portalService.reviewCorrection, (_, __, approve) => (approve ? "Correction applied" : "Correction rejected"));
  return (
    <Panel>
      {rows.length ? (
        <ul className="divide-y">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start gap-x-6 gap-y-3 px-5 py-4">
              <div className="min-w-0 flex-1 basis-72">
                <p className="font-medium">@{c.handle} · {c.field}</p>
                <p className="mt-0.5 text-small"><span className="text-muted-foreground">{c.current == null ? "Current value hidden" : String(c.current)}</span> → <span className="font-mono">{String(c.value)}</span></p>
                <p className="mt-1 text-small text-body">{c.reason} <span className="text-muted-foreground">({c.analyst}, {ago(c.at).toLowerCase()})</span></p>
              </div>
              <Input aria-label="Comment" className="w-56" placeholder="Comment (needed to reject)" value={comments[c.id] ?? ""} onChange={(e) => setComments({ ...comments, [c.id]: e.target.value })} />
              <span className="flex gap-2">
                <Button size="sm" variant="outline" disabled={decide.busy || !(comments[c.id] ?? "").trim()} onClick={() => decide.run([c.id, false, comments[c.id] ?? ""])}>Reject</Button>
                <Button size="sm" disabled={decide.busy} onClick={() => decide.run([c.id, true, comments[c.id] ?? ""])}>Approve</Button>
              </span>
            </li>
          ))}
        </ul>
      ) : <Empty icon={CircleCheck} title="No corrections waiting">Analysts propose changes to submitted and live entries here.</Empty>}
    </Panel>
  );
}
