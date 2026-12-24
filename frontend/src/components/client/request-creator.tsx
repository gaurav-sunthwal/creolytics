"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import type { Platform } from "@/lib/social";

type State = { state: "none" | "requested" } | { state: "listed"; creatorId: string } | { state: "declined"; reason: string };

/** Asks our team to add the person being looked up, or opens them if they are already in Discover. */
export function RequestCreator({ platform, handle }: { platform: Platform; handle: string }) {
  const can = platform === "instagram" || platform === "youtube"; // The only sites Discover has creators from.
  const { data } = useQuery({ queryKey: ["creator-request", platform, handle], queryFn: () => api<State>(`/creator-requests/${platform}/${encodeURIComponent(handle)}`), enabled: can });
  const ask = useAction(() => api<State>("/creator-requests", { method: "POST", json: { platform, handle } }), (r) => (r.state === "listed" ? `@${handle} is already in Discover` : { title: "Request sent", description: "We'll tell you when they're in Discover. Asking is free; unlocking their contact costs 1 credit." }));
  if (!can) return <Button asChild><Link href="/app/discover">Find creators with prices</Link></Button>;
  if (data?.state === "listed") return <Button asChild><Link href={`/app/creator/${data.creatorId}`}>Open in Discover</Link></Button>;
  if (data?.state === "declined") return <p className="max-w-64 text-small text-body">Can&apos;t be added to Discover. {data.reason}</p>;
  if (data?.state === "requested") return <Button disabled><Check /> Requested</Button>;
  return <Button loading={ask.busy} onClick={() => ask.run([])}>{!ask.busy && <Plus />} Add to Discover</Button>;
}
