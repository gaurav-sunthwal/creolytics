"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { CircleCheck } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Flag, QualityBadge, StatusChip } from "@/components/badges";
import { LiveHandle } from "@/components/live-handle";
import { ease } from "@/components/motion";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { ReviewDialog } from "@/components/review-dialog";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { ago, count, day, inr, num, pct, when } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import type { Creator } from "@/types";

type Request = Awaited<ReturnType<typeof adminService.requestQueue>>["pending"][number];
const row = { layout: true, initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, x: 24 }, transition: { duration: 0.25, ease } } as const;

export function Approvals() {
  const router = useRouter();
  const tab = useSearchParams().get("tab") === "lists" ? "lists" : "entries";
  const entries = useQuery({ queryKey: ["entry-queue"], queryFn: adminService.entryQueue });
  const requests = useQuery({ queryKey: ["request-queue"], queryFn: adminService.requestQueue });
  return (
    <>
      <PageHeader title="Approvals">One person adds or requests, a different person approves. Every decision is logged.</PageHeader>
      <Segmented
        label="Queue" value={tab} className="mb-5" onChange={(t) => router.replace(t === "lists" ? "/admin/approvals?tab=lists" : "/admin/approvals", { scroll: false })}
        options={[{ value: "entries", label: `Creator entries (${entries.data?.length ?? 0})` }, { value: "lists", label: `List requests (${requests.data?.pending.length ?? 0})` }]}
      />
      {tab === "entries" ? <Loaded query={entries}>{(rows) => <EntryQueue rows={rows} />}</Loaded> : <Loaded query={requests}>{(d) => <RequestQueue {...d} />}</Loaded>}
    </>
  );
}

function EntryQueue({ rows }: { rows: Creator[] }) {
  const [open, setOpen] = useState<Creator>();
  const review = useAction(adminService.reviewCreator, (_, __, decision) =>
    decision === "approve" ? { title: `${open?.name} approved`, description: "Clients can now find this creator." } : { title: decision === "reject" ? `${open?.name} rejected` : "Changes requested", description: `${open?.verifiedBy} will see your comment.` });
  return (
    <Panel>
      {rows.length ? (
        <ul className="divide-y overflow-hidden">
          <AnimatePresence initial={false}>
            {rows.map((c) => (
              <motion.li key={c.id} {...row} data-testid="pending-creator" className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-card px-5 py-4">
                <span className="flex min-w-0 flex-1 basis-56 items-center gap-3"><Avatar name={c.name} className="size-10" /><span className="min-w-0"><span className="block truncate font-medium">{c.name}</span><span className="block truncate text-small text-muted-foreground"><LiveHandle creator={c} base="/admin/lookup" />, {c.category}, {c.city}</span></span></span>
                <dl className="flex gap-6 text-small">
                  {[["Followers", num(c.followers)], ["Engagement", pct(c.engagementRate)], ["Per reel", inr(c.ratePerReel)]].map(([k, v]) => <div key={k} className="w-20"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-mono">{v}</dd></div>)}
                </dl>
                <QualityBadge score={c.qualityScore} />
                <span className="w-28 text-small text-muted-foreground">{c.verifiedBy}<span className="block">{ago(c.addedAt)}</span></span>
                <Button size="sm" onClick={() => setOpen(c)}>Review</Button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <Empty icon={CircleCheck} title="No creators waiting">Entries from analysts appear here before they go live.</Empty>
      )}
      {open && (
        <ReviewDialog
          title={open.name} description={<><LiveHandle creator={open} base="/admin/lookup" />, added by {open.verifiedBy} {ago(open.addedAt).toLowerCase()}</>} allowChanges busy={review.busy}
          onClose={() => setOpen(undefined)} onDecide={(decision, comment) => review.run([open.id, decision, comment], () => setOpen(undefined))}
        >
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-subtle p-4 sm:grid-cols-4">
            {[
              ["Category", open.category], ["City", open.city], ["Gender", open.gender], ["Languages", open.languages.join(", ")],
              ["Followers", num(open.followers)], ["Avg reel views", num(open.avgReelViews)], ["Engagement", pct(open.engagementRate)], ["Fake followers", pct(open.fakeFollowerPct)],
              ["Quality", open.qualityScore === null ? "Not scored" : `${open.qualityScore} / 100`], ["Per reel", inr(open.ratePerReel)], ["Per story", open.ratePerStory ? inr(open.ratePerStory) : "Not shared"], ["30-day growth", pct(open.followerGrowth30d)],
            ].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 text-sm font-medium">{v}</dd></div>)}
          </dl>
          <dl className="space-y-1.5 text-small text-body">
            {[["Contact", [open.email, open.phone].filter(Boolean).join(", ")], ["DM proof", open.dmProof], ["Notes", open.notes]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="inline font-medium text-foreground">{k}: </dt><dd className="inline">{v}</dd></div>)}
          </dl>
        </ReviewDialog>
      )}
    </Panel>
  );
}

function RequestQueue({ pending, decided }: { pending: Request[]; decided: Request[] }) {
  const [open, setOpen] = useState<Request>();
  const review = useAction(
    (id: string, approve: boolean, comment: string) => adminService.reviewRequest(id, approve, comment),
    (_, __, approve) => ({ title: approve ? "List approved" : "List rejected", description: approve ? `${open?.client.company} can now open ${open?.listName}.` : `${open?.client.company} will see your comment.` }),
  );
  return (
    <div className="space-y-5">
      <Panel title="Waiting for your decision">
        {pending.length ? (
          <ul className="divide-y overflow-hidden border-t">
            <AnimatePresence initial={false}>
              {pending.map((r) => (
                <motion.li key={r.id} {...row} data-testid="list-request" className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-card px-5 py-4">
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="flex flex-wrap items-center gap-2"><span className="font-medium">{r.client.company}</span><span className="font-mono text-xs text-muted-foreground">{r.client.id}</span>{r.peak >= r.flagAt && <Flag unlocks={r.peak} />}</p>
                    <p className="mt-0.5 text-small text-body">{r.listName}, {count(r.creatorIds.length, "creator")}. {r.purpose}</p>
                  </div>
                  <span className="text-small text-muted-foreground">{ago(r.at)}</span>
                  <Button size="sm" onClick={() => setOpen(r)}>Review</Button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <Empty icon={CircleCheck} title="No requests waiting">New list requests from clients appear here.</Empty>
        )}
      </Panel>
      {decided.length > 0 && (
        <Panel title="Decided">
          <ul className="divide-y border-t">
            {decided.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                <StatusChip status={r.status} />
                <span className="min-w-0 flex-1 basis-60"><span className="font-medium">{r.listName}</span> for {r.client.company}{r.comment && <span className="block text-small text-muted-foreground">{r.comment}</span>}</span>
                <span className="text-small text-muted-foreground">{when(r.decidedAt!)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {open && (
        <ReviewDialog
          title={open.listName} description={`Requested by ${open.client.company} (${open.client.id})`} busy={review.busy}
          blocked={open.cost > open.client.credits ? `${open.client.company} has ${open.client.credits} credits and this list needs ${open.cost}, so it can't be approved.` : undefined}
          onClose={() => setOpen(undefined)} onDecide={(decision, comment) => review.run([open.id, decision === "approve", comment], () => setOpen(undefined))}
        >
          {open.peak >= open.flagAt && <div><Flag unlocks={open.peak} /></div>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-subtle p-4 sm:grid-cols-3">
            {[["Campaign", open.campaign], ["Starts", day(open.startDate)], ["List size", count(open.creatorIds.length, "creator")]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 text-sm font-medium">{v}</dd></div>)}
            <div className="col-span-full"><dt className="text-xs text-muted-foreground">Purpose</dt><dd className="mt-0.5 text-sm">{open.purpose}</dd></div>
          </dl>
          <div className="overflow-hidden rounded-lg border">
            <p className="border-b px-4 py-2.5 text-small text-body">Approving uses {open.cost} of their {open.client.credits} credits.</p>
            <ul className="max-h-48 divide-y overflow-y-auto" tabIndex={0} aria-label="Creators in this list">
              {open.creators.map((c) => <li key={c.id} className="flex justify-between gap-3 px-4 py-2 text-small"><span className="truncate">{c.name} <span className="text-muted-foreground">@{c.handle}</span></span><span className="text-muted-foreground">{c.category}</span></li>)}
            </ul>
          </div>
        </ReviewDialog>
      )}
    </div>
  );
}
