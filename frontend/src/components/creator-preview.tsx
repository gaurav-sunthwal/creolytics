"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link2Off } from "lucide-react";
import { CreatorProfile } from "@/components/client/creator-page";
import { Empty, PageSkeleton } from "@/components/page";
import { api } from "@/lib/api";
import type { Detail } from "@/lib/services/creators";

const onHash = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };

/** A creator's own page, drawn exactly as a brand's copy after unlocking. The key is after the #, so it never reaches a server log. */
export function CreatorPreview() {
  const ticket = useSyncExternalStore(onHash, () => location.hash.slice(1), () => null);
  const q = useQuery({ queryKey: ["preview", ticket], enabled: !!ticket, staleTime: Infinity, retry: false,
    queryFn: () => api<Detail>("/creator/preview/open", { method: "POST", json: { ticket } }) });
  if (q.data) return <div className="@container"><CreatorProfile creator={q.data.creator} page={q.data.page} mediaKit={q.data.mediaKit} preview /></div>;
  if (ticket === "" || q.error) return <div role="alert" className="rounded-2xl border bg-card">
    <Empty icon={Link2Off} title="This link didn't open">{q.error?.message ?? "Open it again from your profile in the creator portal."}</Empty>
  </div>;
  return <PageSkeleton />;
}
