"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { Loaded } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { useHome, type State } from "@/lib/home";
import { cn } from "@/lib/utils";

const LISTED: State[] = ["draft", "checking", "changes", "live", "hidden"];

/** Their page as a brand sees it after unlocking, drawn by the main site itself so it can't drift from what brands see. */
export function BrandView({ className }: { className?: string }) {
  const home = useHome();
  const platform = (["instagram", "youtube"] as const).find((p) => LISTED.includes(home.data?.platforms[p]?.state as State));
  // The link works for 30 minutes; a fresh one each time the view opens.
  const query = useQuery({ queryKey: ["preview-link", platform], enabled: !!platform, gcTime: 0, staleTime: 20 * 60_000, retry: false,
    queryFn: () => api<{ url: string }>(`/creator/preview?platform=${platform}`, { method: "POST" }) });
  if (home.data && !platform) return <p className="text-body">Connect Instagram or YouTube first, then your page shows up here.</p>;
  return <Loaded query={query}>{({ url }) =>
    <iframe src={url} title="Your page as a brand sees it" referrerPolicy="no-referrer" className={cn("w-full rounded-2xl border bg-card", className)} />}
  </Loaded>;
}

/** The "See as a brand" button, opening the page in a window over the current one. */
export function SeeAsBrand({ variant }: { variant?: "outline" }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant={variant} onClick={() => setOpen(true)}><Eye /> See as a brand</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex h-[92dvh] w-[96vw] flex-col gap-3 sm:max-w-6xl!">
        <DialogHeader>
          <DialogTitle>See as a brand</DialogTitle>
          <DialogDescription>Your page as a brand sees it once they unlock you. Your email and phone stay hidden.</DialogDescription>
        </DialogHeader>
        {open && <BrandView className="min-h-0 flex-1" />}
      </DialogContent>
    </Dialog>
  </>;
}
