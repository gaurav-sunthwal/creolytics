"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Handshake } from "lucide-react";
import { useCampaigns } from "@/components/client/campaigns";
import { Field } from "@/components/field";
import { Empty, Loaded } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, readPrice, toPost } from "@/lib/deals";
import { inr, isEstimate } from "@/lib/format";
import type { ClientCreator } from "@/types";

/** Shows only for creators who run their own profile here, so someone is there to answer. */
export function OfferButton({ creator }: { creator: ClientCreator }) {
  const [open, setOpen] = useState(false);
  if (!creator.joined || creator.status !== "live") return null;
  return (
    <>
      <Button variant={creator.unlocked ? "default" : "outline"} onClick={() => setOpen(true)}><Handshake /> Send an offer{!creator.unlocked && " · 1 credit"}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto *:min-w-0 sm:max-w-lg!">
          <DialogHeader><DialogTitle>Send {creator.name} an offer</DialogTitle><DialogDescription>They can accept, offer another price, or say no.</DialogDescription></DialogHeader>
          <OfferForm creator={creator} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function OfferForm({ creator: c }: { creator: ClientCreator }) {
  const router = useRouter();
  const query = useCampaigns();
  const [id, setId] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const send = useAction(async (campaign: string, paid: boolean) => api<{ id: string }>(`/campaigns/${campaign}/offers`, { method: "POST", json: { creatorId: c.id, price: paid ? readPrice(typed) : 0, note } }), () => ({ title: "Offer sent", description: "We'll tell you when they answer." }));
  return (
    <Loaded query={query} skeleton={<p className="text-body">Loading your campaigns</p>}>
      {(all) => {
        const rows = all.filter((x) => x.status !== "closed");
        const picked = rows.find((x) => x.id === id) ?? rows[0];
        if (!picked) return <Empty title="Write the brief first" action={<Button asChild><Link href="/app/campaigns?id=new">New campaign</Link></Button>}>An offer belongs to a campaign, so the creator knows what to make. Choose &quot;Only who I ask&quot; to keep it private.</Empty>;
        const paid = picked.pay === "paid";
        return (
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); send.run([picked.id, paid], (r) => router.push(`/app/campaigns?deal=${r.id}`)); }}>
            <Field id="campaign" label="Campaign" hint={`${toPost(picked.deliverables)}. ${budget(picked)}.`}><select id="campaign" className="focus-ring h-11 w-full rounded-lg border border-input bg-card px-3" value={picked.id} onChange={(e) => setId(e.target.value)}>{rows.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field>
            {paid && <Field id="offer-price" label="Your price for everything, in rupees" hint={c.ratePerReel && !isEstimate(c) ? `They ask ${inr(c.ratePerReel)} for one reel.` : undefined}><Input id="offer-price" required inputMode="numeric" autoComplete="off" maxLength={14} value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>}
            <Field id="offer-note" label="Message, if you like"><Textarea id="offer-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-small text-body">{c.unlocked ? "This uses no credits." : "This also unlocks their contact and full report."}</p><Button type="submit" loading={send.busy}>Send offer{!c.unlocked && " · 1 credit"}</Button></div>
          </form>
        );
      }}
    </Loaded>
  );
}
