"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { CircleCheck } from "lucide-react";
import { Flag, StatusChip } from "@/components/badges";
import { ease } from "@/components/motion";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { ReviewDialog } from "@/components/review-dialog";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { ago, count, day, when } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import { portalService } from "@/lib/services/portal";
import { EntryReviewQueue, SpotCheck } from "@/components/admin/entry-review";

type Request = Awaited<ReturnType<typeof adminService.requestQueue>>["pending"][number];
const row = { layout: true, initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, x: 24 }, transition: { duration: 0.25, ease } } as const;

export function Approvals() {
  const router = useRouter();
  const param = useSearchParams().get("tab");
  const tab = param === "lists" || param === "spot-check" ? param : "entries";
  const entries = useQuery({ queryKey: ["entry-queue"], queryFn: portalService.queue });
  // The sample is random, so it is kept until the page is loaded again.
  const sample = useQuery({ queryKey: ["spot-check"], queryFn: portalService.spotCheck, enabled: tab === "spot-check", staleTime: Infinity });
  const requests = useQuery({ queryKey: ["request-queue"], queryFn: adminService.requestQueue });
  return (
    <>
      <PageHeader title="Approvals">Creators the AI wasn&apos;t sure about, a sample of the rest, and list requests from clients. Every decision is logged.</PageHeader>
      <Segmented
        label="Queue" value={tab} className="mb-5" onChange={(t) => router.replace(t === "entries" ? "/admin/approvals" : `/admin/approvals?tab=${t}`, { scroll: false })}
        options={[
          { value: "entries", label: `Creators to check (${entries.data?.length ?? 0})` }, { value: "spot-check", label: "Spot check" },
          { value: "lists", label: `List requests (${requests.data?.pending.length ?? 0})` },
        ]}
      />
      {tab === "entries" ? <Loaded query={entries}>{(rows) => <EntryReviewQueue rows={rows} />}</Loaded>
        : tab === "spot-check" ? <Loaded query={sample}>{(rows) => <SpotCheck rows={rows} />}</Loaded>
        : <Loaded query={requests}>{(d) => <RequestQueue {...d} />}</Loaded>}
    </>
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
