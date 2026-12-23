"use client";

import { Avatar } from "@/components/avatar";
import { AudienceChip, Joined, LastVerified, QualityBadge, Rising } from "@/components/badges";
import { UnlockButton } from "@/components/client/unlock";
import { Button } from "@/components/ui/button";
import { num, pct, rate, typicalViews } from "@/lib/format";
import type { ExampleListing } from "@/lib/discover-demo";
import type { ClientCreator } from "@/types";

export function CreatorCard({ creator: c, onOpen, onUnlock, busy, children }: {
  creator: ClientCreator | ExampleListing; onOpen: (id: string) => void; onUnlock: (id: string) => void; busy?: boolean; children?: React.ReactNode;
}) {
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 transition-colors hover:border-border-strong">
      <div className="flex items-start gap-3">
        <button onClick={() => onOpen(c.id)} className="focus-ring group flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
          <Avatar name={c.name} src={c.avatar} className="size-11 text-sm" />
          <span className="min-w-0">
            <span className="block truncate font-medium group-hover:text-primary">{c.name}</span>
            <span className="block truncate text-small text-muted-foreground">{c.category}, {c.city}</span>
            <span className="block truncate text-xs text-body">{c.handle}{!("example" in c) && !!c.also?.length && " · IG + YouTube"}</span>
          </span>
        </button>
        {children}
      </div>
      <dl className="my-4 grid grid-cols-3 gap-2 border-y py-3.5">
        {[[c.platform === "youtube" ? "Subscribers" : "Followers", num(c.followers)], [c.platform === "youtube" ? "Median video views" : "Median Reel views", typicalViews(c)], ["Engagement", pct(c.engagementRate)]].map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono text-sm">{v}</dd></div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-2"><QualityBadge score={c.qualityScore} /><AudienceChip audience={c.audience} />{c.isRising && <Rising />}{c.joined && <Joined />}<LastVerified at={c.lastVerifiedAt} fetched={!!c.statsAt} /></div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <p><span className="font-mono font-medium">{rate(c)}</span> <span className="text-small text-muted-foreground">{c.platform === "youtube" ? "a video" : c.ratePerReel ? "a reel" : "reel rate"}</span></p>
        {"example" in c ? <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}>View sample</Button> : c.unlocked ? <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}>View contact</Button> : <UnlockButton busy={busy} onClick={() => onUnlock(c.id)} />}
      </div>
    </article>
  );
}
