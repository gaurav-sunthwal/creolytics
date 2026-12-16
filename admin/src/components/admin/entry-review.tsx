"use client";

import { useState } from "react";
import { CircleCheck, Eye, TriangleAlert } from "lucide-react";
import { CategorySelect, CreatorFacts, platformName } from "@/components/admin/creator-facts";
import { Chip } from "@/components/badges";
import { Field } from "@/components/field";
import { Empty, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { ago, num } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import { portalService, REJECT_REASONS, type QueuedEntry } from "@/lib/services/portal";
import { CONTACT_TYPES, type Entry } from "@/types/portal";

const LABELS = { approve: "Approve", changes: "Send back", reject: "Reject" };
/** What the admin can comment on when sending a creator back. Keys match the analyst's form. */
const COMMENTABLE = [["name", "Name"], ["category", "Category"], ["city", "City"], ["consent", "Consent"], ["contacts.email", "Email"], ["contacts.phone", "Phone"]] as const;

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
              <span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">@{c.handle}</span><span className="block truncate text-small text-muted-foreground">{platformName(c.platform)}, {num(c.followers)} followers</span></span>
              <span className="flex flex-wrap gap-1.5">
                {c.status === "review" && <Chip tone="accent">In review</Chip>}
                {c.duplicateWarning && <Chip tone="bad" icon={TriangleAlert}>Possible duplicate</Chip>}
                {c.flags.map((f) => <Chip key={f} tone="warn" icon={TriangleAlert}>{f}</Chip>)}
              </span>
              <span className="w-32 text-small text-muted-foreground">{c.verifiedBy}<span className="block">{ago(c.addedAt)}</span></span>
              <Button size="sm" onClick={() => start(c)}>Review</Button>
            </li>
          ))}
        </ul>
      ) : <Empty icon={CircleCheck} title="Nothing to check">Creators the AI wasn&apos;t sure about wait here, oldest first.</Empty>}
      {open && <ReviewEntry e={open} onClose={() => setOpen(undefined)} />}
    </Panel>
  );
}

/** Contacts stay masked until the admin asks, and each ask is logged. */
export function Contacts({ e }: { e: Pick<Entry, "id" | "contacts"> }) {
  const [revealed, setRevealed] = useState<Awaited<ReturnType<typeof portalService.reveal>>>();
  const reveal = useAction(portalService.reveal, () => ({ title: "Contacts shown", description: "This reveal is in the audit log." }));
  const found = CONTACT_TYPES.filter((t) => e.contacts[t]);
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3"><p className="font-medium">Contacts</p>{found.length > 0 && !revealed && <Button size="sm" variant="outline" loading={reveal.busy} onClick={() => reveal.run([e.id], setRevealed)}><Eye /> Reveal (logged)</Button>}</div>
      {found.length ? (
        <dl className="mt-3 grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {found.map((t) => (
            <div key={t}><dt className="text-xs text-muted-foreground">{t.replace("_", " ")}{revealed?.sources[t] === "bio" ? ", from their public bio" : ""}</dt><dd className="font-mono text-sm select-all">{revealed?.contacts[t] ?? e.contacts[t]}</dd></div>
          ))}
        </dl>
      ) : <p className="mt-1 text-small text-muted-foreground">None in their public bio.</p>}
    </div>
  );
}

function ReviewEntry({ e, onClose }: { e: QueuedEntry; onClose: () => void }) {
  const [mode, setMode] = useState<"approve" | "changes" | "reject">("approve");
  const [category, setCategory] = useState(e.category || e.ai?.category || "");
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const review = useAction(portalService.review, (_, __, d) => (d === "approve" ? `@${e.handle} is live` : d === "changes" ? `Sent back to ${e.verifiedBy}` : `@${e.handle} rejected`));
  const decide = () => review.run([e.id, mode, mode === "approve" ? { comment, category } : mode === "changes" ? { comment, fieldComments: fields } : { comment, reason }], onClose);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>{e.name || `@${e.handle}`}</DialogTitle><DialogDescription>@{e.handle}. Added by {e.verifiedBy}, {ago(e.addedAt).toLowerCase()}</DialogDescription></DialogHeader>
        {(e.duplicateWarning || e.flags.length > 0) && (
          <ul className="space-y-1.5 rounded-lg bg-warning-soft p-3.5 text-small text-warning">
            {e.duplicateWarning && <li>Another record shares this handle or a contact.</li>}
            {e.flags.map((f) => <li key={f}>{f}</li>)}
          </ul>
        )}
        <CreatorFacts c={e} />
        <Contacts e={e} />
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Decision</legend>
          {(["approve", "changes", "reject"] as const).map((m) => (
            <label key={m} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-secondary">
              <input type="radio" name="decision" className="accent-primary" checked={mode === m} onChange={() => setMode(m)} /> {LABELS[m]}
            </label>
          ))}
        </fieldset>
        {mode === "changes" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {COMMENTABLE.map(([k, label]) => <Field key={k} id={`fc-${k}`} label={label}><Input id={`fc-${k}`} placeholder="What to fix" value={fields[k] ?? ""} onChange={(ev) => setFields({ ...fields, [k]: ev.target.value })} /></Field>)}
          </div>
        ) : mode === "approve" ? (
          <Field id="category" label="Category"><CategorySelect id="category" value={category} onChange={setCategory} /></Field>
        ) : (
          <Field id="reason" label="Reason" hint="A rejected creator can't be added again.">
            <select id="reason" className="focus-ring h-11 w-full rounded-lg border border-input bg-card px-3" value={reason} onChange={(ev) => setReason(ev.target.value)}>
              <option value="">Choose a reason</option>{REJECT_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
        )}
        <Field id="comment" label={mode === "changes" ? "Comment for the analyst" : "Note (optional)"}><Textarea id="comment" value={comment} onChange={(ev) => setComment(ev.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={mode === "approve" ? !category : mode === "reject" ? !reason : !(comment.trim() || Object.values(fields).some((v) => v.trim()))} loading={review.busy} onClick={decide}>{LABELS[mode]}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

/** A random few of today's automatic additions per analyst, so someone looks at what went live unchecked. */
export function SpotCheck({ rows }: { rows: Entry[] }) {
  const [open, setOpen] = useState<Entry>();
  const hide = useAction(adminService.setCreatorActive, () => ({ title: "Creator hidden", description: "Brands can't see it now." }));
  return (
    <Panel title="Added today without a check" note="Up to 5 random creators per analyst. Refresh the page for others.">
      {rows.length ? (
        <ul className="divide-y border-t">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
              <span className="min-w-0 flex-1 basis-56"><span className="block truncate font-medium">@{c.handle}</span><span className="block truncate text-small text-muted-foreground">{platformName(c.platform)}, {num(c.followers)} followers</span></span>
              <Chip tone="accent">{c.category}</Chip>
              <span className="w-32 text-small text-muted-foreground">{c.verifiedBy}<span className="block">{ago(c.addedAt)}</span></span>
              <Button size="sm" variant="outline" onClick={() => setOpen(c)}>Look</Button>
            </li>
          ))}
        </ul>
      ) : <Empty icon={CircleCheck} title="Nothing added yet today">Creators that went live by themselves show up here.</Empty>}
      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(undefined)}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader><DialogTitle>{open.name}</DialogTitle><DialogDescription>@{open.handle}. Change its category in Creators.</DialogDescription></DialogHeader>
            <CreatorFacts c={open} />
            <div className="flex justify-end gap-2"><Button variant="destructive" loading={hide.busy} onClick={() => hide.run([open.id, false], () => setOpen(undefined))}>Hide from brands</Button><Button onClick={() => setOpen(undefined)}>Looks right</Button></div>
          </DialogContent>
        </Dialog>
      )}
    </Panel>
  );
}
