"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { QualityBadge } from "@/components/badges";
import { Field } from "@/components/field";
import { Empty, Loaded } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, readPrice, toPost, type Campaign } from "@/lib/deals";
import { count, inr, isEstimate, num } from "@/lib/format";
import type { ClientCreator } from "@/types";

type Match = { creator: ClientCreator; share: boolean };

/** One offer to every creator you tick. Lists only people who fit the campaign and are here to answer. */
export function BulkOffer({ campaign }: { campaign: Campaign }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Send /> Offer to many</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto *:min-w-0 sm:max-w-2xl!">
          <DialogHeader><DialogTitle>Offer to many creators</DialogTitle><DialogDescription>They all fit this campaign and take offers here. Each one gets the same offer and answers separately.</DialogDescription></DialogHeader>
          <BulkForm campaign={campaign} onSent={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function BulkForm({ campaign: c, onSent }: { campaign: Campaign; onSent: () => void }) {
  const query = useQuery({ queryKey: ["matches", c.id], queryFn: () => api<Match[]>(`/campaigns/${c.id}/matches`) });
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const paid = c.pay === "paid";
  const send = useAction(
    async (creatorIds: string[]) => api<{ sent: number; skipped: number }>(`/campaigns/${c.id}/offers/bulk`, { method: "POST", json: { creatorIds, price: paid ? readPrice(typed) : 0, note } }),
    (r) => ({ title: `${count(r.sent, "offer")} sent`, description: r.skipped ? `${r.skipped} left out: they already have an offer or stopped taking them. You weren't charged for those.` : "We'll tell you when they answer." }),
  );
  return (
    <Loaded query={query} skeleton={<p className="text-body">Looking for creators who fit</p>}>
      {(rows) => {
        if (!rows.length) return <Empty title="Nobody new fits right now" action={<Button asChild variant="outline"><Link href="/app/discover?joined=1">Look in Discover</Link></Button>}>Everyone who fits is already in this campaign, or your limits on category, city, language or followers are too narrow.</Empty>;
        const chosen = rows.filter((r) => picked.includes(r.creator.id));
        const cost = chosen.filter((r) => !r.creator.unlocked).length;
        const all = chosen.length === rows.length;
        return (
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (chosen.length) send.run([chosen.map((r) => r.creator.id)], onSent); }}>
            <fieldset>
              <legend className="sr-only">Creators</legend>
              <div className="mb-2 flex items-center justify-between gap-3 text-small"><span className="text-body">{chosen.length} of {rows.length} picked</span><Button type="button" size="sm" variant="ghost" onClick={() => setPicked(all ? [] : rows.map((r) => r.creator.id))}>{all ? "Pick none" : "Pick all"}</Button></div>
              <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
                {rows.map(({ creator: x, share }) => (
                  <li key={x.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-subtle has-checked:bg-secondary/60">
                      <input type="checkbox" className="focus-ring size-4.5 shrink-0 rounded accent-primary" checked={picked.includes(x.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, x.id] : picked.filter((i) => i !== x.id))} />
                      <Avatar name={x.name} src={x.avatar} />
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.name}</span><span className="block truncate text-small text-muted-foreground">{[x.category, x.city, `${num(x.followers)} followers`].filter(Boolean).join(", ")}{c.pay === "commission" && share && ". Open to a share of sales"}</span></span>
                      {paid && x.ratePerReel != null && x.ratePerReel > 0 && !isEstimate(x) && <span className="text-small whitespace-nowrap text-body max-sm:hidden">{inr(x.ratePerReel)} a reel</span>}
                      <span className="max-sm:hidden"><QualityBadge score={x.qualityScore} /></span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
            {paid ? <Field id="bulk-price" label="Your price for each creator, in rupees" hint={`For everything: ${toPost(c.deliverables)}. They can ask for another price.`}><Input id="bulk-price" required inputMode="numeric" autoComplete="off" maxLength={14} value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
              : <p className="text-body">Each creator is offered: {budget(c)}.</p>}
            <Field id="bulk-note" label="Message, if you like"><Textarea id="bulk-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-small text-body">1 credit for each creator you haven&apos;t unlocked yet. It opens their contact too.</p><Button type="submit" disabled={!chosen.length} loading={send.busy}>{chosen.length ? `Send ${count(chosen.length, "offer")}` : "Send offers"}{cost > 0 && ` · ${count(cost, "credit")}`}</Button></div>
          </form>
        );
      }}
    </Loaded>
  );
}
