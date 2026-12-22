"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ArrowLeft, Check, Clock, Send, ShieldCheck, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { QualityBadge, StatusChip } from "@/components/badges";
import { ease } from "@/components/motion";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { ContactValue } from "@/components/client/unlock";
import { Protected } from "@/components/protected";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { count, day, num, rate, when } from "@/lib/format";
import { requestService } from "@/lib/services/lists";
import { cn } from "@/lib/utils";
import type { ListRequest } from "@/types";

export function Requests() {
  const view = useSearchParams().get("view");
  return view ? <ApprovedList key={view} id={view} /> : <RequestList />;
}

function RequestList() {
  const query = useQuery({ queryKey: ["requests"], queryFn: requestService.mine });
  return (
    <>
      <PageHeader title="List requests">Track approvals, review feedback and open approved lists.</PageHeader>
      <Loaded query={query}>
        {(rows) =>
          rows.length ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {rows.map((r) => (
                <li key={r.id} className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2"><h2 className="text-base">{r.listName}</h2><StatusChip status={r.status} /></div>
                    <p className="mt-1 text-small text-muted-foreground">{count(r.creatorIds.length, "creator")} for {r.campaign}, starting {day(r.startDate)}</p>
                    <p className="mt-2 text-small text-body">{r.purpose}</p>
                    {r.comment && <p className="mt-2 text-sm font-medium">Reviewer feedback — {r.comment}</p>}
                    <details className="mt-2 max-w-lg">
                      <summary className="focus-ring w-fit cursor-pointer rounded py-2 text-small font-medium text-primary">Request history</summary>
                      <Timeline request={r} />
                    </details>
                  </div>
                  <div className="lg:w-36 lg:text-right">
                    {r.status === "approved" ? <Button asChild size="sm"><Link href={`/app/requests?view=${r.id}`}>Open list</Link></Button>
                      : r.status === "rejected" ? <Button asChild size="sm" variant="outline"><Link href={`/app/shortlists?list=${r.listId}`}>Edit and resend</Link></Button> : <Button asChild size="sm" variant="outline"><Link href={`/app/shortlists?list=${r.listId}`}>View shortlist</Link></Button>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Panel><Empty icon={Send} title="No requests yet" action={<Button asChild variant="outline"><Link href="/app/shortlists">Open shortlists</Link></Button>}>Pick a shortlist and choose Request approval.</Empty></Panel>
          )
        }
      </Loaded>
    </>
  );
}

function Timeline({ request: r }: { request: ListRequest }) {
  const done = r.status !== "pending";
  const steps = [
    { label: "Submitted", note: when(r.at), state: "done" },
    { label: "Under review", note: done ? "Checked by our team" : "Usually within a working day", state: done ? "done" : "now" },
    { label: r.status === "rejected" ? "Rejected" : "Approved", note: r.decidedAt ? when(r.decidedAt) : "Not decided yet", state: done ? (r.status === "rejected" ? "bad" : "done") : "next" },
  ];
  return (
    <div>
      <ol className="grid grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="relative pr-3">
            {i < 2 && (
              <span aria-hidden className="absolute top-3 right-0 left-6 h-0.5 bg-border">
                {(i === 0 || done) && <motion.span className="block h-full origin-left bg-primary" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.4, delay: 0.15 + i * 0.3, ease }} />}
              </span>
            )}
            <span className={cn("relative flex size-6 items-center justify-center rounded-full", s.state === "done" && "bg-primary text-white", s.state === "now" && "bg-warning-soft text-warning ring-1 ring-warning/40", s.state === "bad" && "bg-destructive text-white", s.state === "next" && "border bg-card")}>
              {s.state === "done" && <Check className="size-3.5" strokeWidth={2.5} />}{s.state === "now" && <Clock className="size-3.5" />}{s.state === "bad" && <X className="size-3.5" strokeWidth={2.5} />}
            </span>
            <span className={cn("mt-2 block text-small font-medium", s.state === "next" && "text-muted-foreground")}>{s.label}</span>
            <span className="block text-xs text-muted-foreground">{s.note}</span>
          </li>
        ))}
      </ol>

    </div>
  );
}

/** Read-only and watermarked. There is no download on purpose. */
function ApprovedList({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["approved-list", id], queryFn: () => requestService.approvedList(id) });
  return (
    <>
      <Link href="/app/requests" className="focus-ring touch-target mb-4 inline-flex items-center gap-1.5 rounded text-small font-medium text-body hover:text-foreground"><ArrowLeft className="size-4" /> List requests</Link>
      <Loaded query={query}>
        {({ request, client, creators }) => (
          <>
            <PageHeader title={request.listName} actions={<StatusChip status="approved" />}>{count(creators.length, "creator")} for {request.campaign}, starting {day(request.startDate)}.</PageHeader>
            <p className="mb-5 flex items-start gap-2.5 rounded-2xl border bg-card px-5 py-3.5 text-small text-body"><ShieldCheck className="size-5 shrink-0 text-primary" strokeWidth={1.75} /> This list is licensed to {client.company}. Sharing is tracked.</p>
            <Panel>
              <Protected className="@container">
                <ul className="divide-y @min-[62rem]:hidden">
                  {creators.map(c => (
                    <li key={c.id} className="space-y-3 p-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} src={c.avatar} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{c.name}</p>
                          <p className="truncate text-small text-body">{[c.handle, c.category, c.city].filter(Boolean).join(" / ")}</p>
                        </div>
                        <QualityBadge score={c.qualityScore} />
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-2 text-small text-body">
                        <span>{num(c.followers)} {c.platform === "youtube" ? "subscribers" : "followers"}</span>
                        <span>Video {rate(c)}</span>
                        {c.platform !== "youtube" && <span>Story {rate(c, "story")}</span>}
                      </div>
                      <div className="flex flex-wrap gap-4 text-small [overflow-wrap:anywhere]">
                        <div className="flex items-center gap-2">Email <ContactValue creator={c} field="email" /></div>
                        <div className="flex items-center gap-2">Phone <ContactValue creator={c} field="phone" /></div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="@max-[62rem]:hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Creator</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Followers</TableHead><TableHead className="text-right">Quality</TableHead>
                        <TableHead className="text-right">Per video</TableHead><TableHead className="text-right">Per story</TableHead><TableHead>Email</TableHead><TableHead>Phone</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {creators.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={c.name} src={c.avatar} /><span><span className="block font-medium">{c.name}</span><span className="block text-small text-muted-foreground">{c.handle}</span></span></span></TableCell>
                          <TableCell>{c.category}<span className="block text-small text-muted-foreground">{c.city}</span></TableCell>
                          <TableCell className="text-right font-mono text-small">{num(c.followers)}</TableCell>
                          <TableCell className="text-right"><QualityBadge score={c.qualityScore} /></TableCell>
                          <TableCell className="text-right font-mono text-small">{rate(c)}</TableCell>
                          <TableCell className="text-right font-mono text-small">{c.platform === "youtube" ? "—" : rate(c, "story")}</TableCell>
                          <TableCell className="text-small"><ContactValue creator={c} field="email" /></TableCell>
                          <TableCell className="text-small"><ContactValue creator={c} field="phone" /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </Protected>
            </Panel>
          </>
        )}
      </Loaded>
    </>
  );
}
