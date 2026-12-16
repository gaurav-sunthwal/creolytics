"use client";

import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { CreatorForm, FetchedNumbers } from "@/components/analyst/creator-form";
import { StatusChip } from "@/components/badges";
import { CreatorLink } from "@/components/creator-link";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { when } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";
import type { CreatorStatus } from "@/types";

const STEP: Record<CreatorStatus, string> = { draft: "Draft", pending: "Waiting for the admin", review: "Admin opened it", changes: "Sent back for changes", live: "Live", rejected: "Rejected", inactive: "Archived" };

export function EntryPage({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["entry", id], queryFn: () => analystService.entry(id) });
  return (
    <Loaded query={query}>
      {(e) => (
        <>
          <PageHeader title={e.name || `@${e.handle}`} actions={<StatusChip status={e.status} />}>@{e.handle}. Change anything below, then save.</PageHeader>
          {e.reviewComment && <p className="mb-5 rounded-xl border bg-warning-soft px-5 py-3.5 text-small text-warning"><span className="font-medium">Admin:</span> {e.reviewComment}</p>}
          <div className="grid items-start gap-5 xl:grid-cols-[360px_1fr]">
            <div className="space-y-5">
              <FetchedNumbers e={e} />
              {e.flags.length > 0 && <Panel title="For the admin to check"><ul className="space-y-2 p-5 pt-1">{e.flags.map((f) => <li key={f} className="flex gap-2 text-small text-warning"><TriangleAlert className="mt-0.5 size-4 shrink-0" /> {f}</li>)}</ul></Panel>}
              {e.status !== "rejected" && e.status !== "inactive" && <Panel title="Ask the creator"><div className="p-5 pt-0"><CreatorLink c={e} make={analystService.link} /></div></Panel>}
              <Panel title="History">
                <ol className="space-y-3 p-5 pt-1">
                  {e.history.map((h, i) => <li key={i} className="text-small"><span className="font-medium">{STEP[h.to]}</span> <span className="text-muted-foreground">{when(h.at)}</span>{h.comment && <span className="block text-body">{h.comment}</span>}</li>)}
                </ol>
              </Panel>
            </div>
            {/* Starts again when the creator answers, so an old price in the form can't overwrite theirs. */}
            <CreatorForm key={`${e.id} ${e.shared?.at}`} e={e} />
          </div>
        </>
      )}
    </Loaded>
  );
}
