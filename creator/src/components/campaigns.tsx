"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { Brief } from "@/components/deal";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, readPrice, toPost, type Lead } from "@/lib/deals";
import { day } from "@/lib/format";
import { useHome } from "@/lib/home";

export const useLeads = () => useQuery({ queryKey: ["leads"], queryFn: () => api<Lead[]>("/creator/campaigns") });

export function Campaigns() {
  const query = useLeads();
  const { data: home } = useHome();
  const [open, setOpen] = useState<Lead>();
  const live = home?.state === "live";
  return (
    <>
      <PageHeader title="Campaigns">Brands looking for creators like you. Applying is free.</PageHeader>
      <Loaded query={query}>
        {(rows) => rows.length ? (
          <ul className="space-y-4">
            {rows.map((c) => (
              <li key={c.id} className="rounded-2xl border bg-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 basis-64"><h2 className="text-lg break-words">{c.title}</h2><p className="text-small text-muted-foreground">{c.brand.name}</p></div>
                  <Button onClick={() => setOpen(c)}>Read and apply</Button>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {[["They pay", budget(c)], ["You make", toPost(c.deliverables)], ["Apply by", day(c.applyBy)]].map(([k, v]) => <div key={k}><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <Panel>
            {home && !live
              ? <Empty icon={Megaphone} title="Go live first" action={<Button asChild><Link href="/home">See what&apos;s left</Link></Button>}>You&apos;ll see campaigns here once brands can see you.</Empty>
              : <Empty icon={Megaphone} title="Nothing fits you right now">New campaigns that match your category, city, languages and followers show up here, and in your notifications.</Empty>}
          </Panel>
        )}
      </Loaded>
      {open && <Apply lead={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}

function Apply({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const router = useRouter();
  const paid = lead.pay === "paid";
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const apply = useAction(async () => api<{ id: string }>(`/creator/campaigns/${lead.id}/apply`, { method: "POST", json: { price: paid ? readPrice(price) : 0, note } }), () => ({ title: "Application sent", description: "We'll tell you when the brand answers." }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto *:min-w-0 sm:max-w-xl!">
        <DialogHeader><DialogTitle>{lead.title}</DialogTitle><DialogDescription>From {lead.brand.name}</DialogDescription></DialogHeader>
        <Brief campaign={lead} />
        <form className="space-y-5 border-t pt-5" onSubmit={(e) => { e.preventDefault(); apply.run([], (r) => router.push(`/deals/${r.id}`)); }}>
          {paid && <Field id="price" label="Your price, in rupees" hint={`For everything: ${toPost(lead.deliverables)}`}><Input id="price" required inputMode="numeric" autoComplete="off" maxLength={14} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>}
          <Field id="note" label="Why you're a good fit" hint="Optional. Leave out your phone and email: the brand gets them when it accepts."><Textarea id="note" maxLength={2000} rows={4} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex justify-end"><Button type="submit" loading={apply.busy}>Apply</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
