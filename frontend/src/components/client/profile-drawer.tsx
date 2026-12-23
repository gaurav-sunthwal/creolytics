"use client";

import { CreatorSheet } from "./creator-sheet";
import { CreatorProfile } from "./creator-page";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flag, UserCheck } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Pair } from "@/components/client/report";
import { Chip, LastVerified } from "@/components/badges";
import { UnlockButton } from "@/components/client/unlock";
import { Field } from "@/components/field";
import { Loaded } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { day, inr, num, rate } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import type { Benchmark, ClientCreator } from "@/types";


export function ProfileDrawer({ id, onOpen, onClose, onUnlock, busy, listMenu }: {
  id: string;
  onOpen: (id: string) => void;
  onClose: () => void;
  onUnlock: (id: string) => void;
  busy: boolean;
  listMenu: (creator: ClientCreator) => React.ReactNode;
}) {
  const query = useQuery({ queryKey: ["creator", id], queryFn: () => creatorService.get(id) });
  return (
    <CreatorSheet key={id} name={query.data?.creator.name ?? "Creator profile"} onClose={onClose}>
      <Loaded query={query} skeleton={<DrawerSkeleton />}>
        {({ creator, page, benchmark, similar, reported, mediaKit, ...insight }) => (
          <div className="space-y-6">
            <CreatorProfile creator={creator} page={page} mediaKit={mediaKit} actions={listMenu(creator)} insight={insight}
              unlock={<UnlockButton size="default" busy={busy} onClick={() => onUnlock(creator.id)} />}
              benchmark={benchmark && creator.ratePerReel != null && creator.ratePerReel > 0 ? <RateBenchmark rate={creator.ratePerReel} benchmark={benchmark} /> : null} />

            {similar.length > 0 && (
              <section className="rounded-xl border p-5">
                <h3 className="text-base">Similar creators</h3>
                <ul className="-mx-2 mt-2">
                  {similar.map((c) => (
                    <li key={c.id}>
                      <button onClick={() => onOpen(c.id)} className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-subtle">
                        <Avatar name={c.name} src={c.avatar} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.name}</span><span className="block text-small text-muted-foreground">{num(c.followers)} followers{c.city && `, ${c.city}`}</span></span>
                        <span className="font-mono text-small">{rate(c)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <footer className="space-y-3 border-t pt-5">
              <p className="flex items-center gap-2 text-small text-body"><UserCheck className="size-4 text-primary" /> {creator.statsAt ? `Numbers read from ${creator.platform === "youtube" ? "YouTube" : "Instagram"} on ${day(creator.statsAt)}. Added by ${creator.verifiedBy}.` : `Verified by ${creator.verifiedBy} on ${day(creator.lastVerifiedAt)}, then checked by an admin.`}</p>
              {!creator.statsAt && <p><LastVerified at={creator.lastVerifiedAt} /></p>}
              <ReportData creatorId={creator.id} reported={reported} />
            </footer>
          </div>
        )}
      </Loaded>
    </CreatorSheet>
  );
}

export function RateBenchmark({ rate, benchmark }: { rate: number; benchmark: Benchmark }) {
  const { diffPct, average, label, sample } = benchmark;
  return (
    <div className="p-5">
      <p className="text-small text-body">
        <span className="font-medium text-foreground">{diffPct === 0 ? "Right at" : `${Math.abs(diffPct)}% ${diffPct < 0 ? "below" : "above"}`} the average rate</span> for {label}.
      </p>
      <div className="mt-3"><Pair format={inr} rows={[["This creator", rate], ["Average", average]]} /></div>
      <p className="mt-3 text-xs text-muted-foreground">Based on {sample} creators in this database.</p>
    </div>
  );
}

function ReportData({ creatorId, reported }: { creatorId: string; reported: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const report = useAction(creatorService.report, () => ({ title: "Report sent", description: "An analyst will check this record again." }));
  if (reported) return <Chip tone="warn" icon={Flag}>Reported. An analyst is checking this record.</Chip>;
  if (!open) return <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Flag /> Report incorrect data</Button>;
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) report.run([creatorId, reason.trim()]); }}>
      <Field id="report" label="What is wrong?"><Textarea id="report" autoFocus maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="The phone number doesn't connect" /></Field>
      <div className="flex gap-2"><Button size="sm" type="submit" loading={report.busy} disabled={!reason.trim()}>Send report</Button><Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>Cancel</Button></div>
    </form>
  );
}

function DrawerSkeleton() {
  return (
    <div className="space-y-5 p-5 sm:p-7" aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-4"><Skeleton className="size-14 rounded-full" /><div className="space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-56" /></div></div>
      <Skeleton className="h-24 rounded-xl" /><Skeleton className="h-44 rounded-xl" /><Skeleton className="h-56 rounded-xl" />
    </div>
  );
}
