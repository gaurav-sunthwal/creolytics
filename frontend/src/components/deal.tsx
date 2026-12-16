"use client";

// The same file is in frontend/src/components and creator/src/components. Change both.
import { useState } from "react";
import { ChevronDown, Copy, ExternalLink, FileDown, Flag } from "lucide-react";
import { toast } from "sonner";
import { Chip } from "@/components/badges";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, price, readPrice, standing, toPost, trackedLink, type Agreement, type Campaign, type DealAction, type DealFull, type Side } from "@/lib/deals";
import { day, inr, num, when } from "@/lib/format";
import { cn } from "@/lib/utils";

/** What the brand wants, as both sides read it. */
export function Brief({ campaign: c }: { campaign: Campaign }) {
  const rows: [string, React.ReactNode][] = [
    ["To make", toPost(c.deliverables)], ["Pay", budget(c)], ["Last day to apply", day(c.applyBy)], ...(c.goLive ? [["Post by", day(c.goLive)] as [string, string]] : []),
  ];
  return (
    <div className="space-y-4">
      <p className="whitespace-pre-line break-words text-body">{c.brief}</p>
      <dl className="grid grid-cols-2 gap-4">{rows.map(([k, v]) => <div key={k}><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>)}</dl>
      {c.productUrl && <a href={c.productUrl} target="_blank" rel="noreferrer nofollow" className="focus-ring inline-flex max-w-full items-center gap-1.5 rounded font-medium text-primary underline-offset-4 hover:underline"><ExternalLink className="size-4 shrink-0" /><span className="truncate">{c.productUrl.replace(/^https?:\/\/(www\.)?/, "")}</span></a>}
    </div>
  );
}

const ASKS: Partial<Record<DealAction, { label: string; button: string; hint?: string }>> = {
  changes: { label: "What needs to change?", button: "Ask for changes" },
  cancel: { label: "Why are you cancelling?", button: "Cancel the deal", hint: "The other side sees this." },
  report: { label: "What went wrong?", button: "Send to our team", hint: "Only our team reads this. They can then read this deal's messages." },
};
const PLAIN: Partial<Record<DealAction, string>> = { decline: "Decline", withdraw: "Take it back", approve: "Approve the post", sales: "Report sales", paid: "I've been paid", cancel: "Cancel", changes: "Ask for changes", counter: "Offer another price" };
const DONE: Record<DealAction, string> = {
  accept: "Accepted", counter: "New price sent", decline: "Declined", withdraw: "Taken back", cancel: "Deal cancelled", posted: "Sent to the brand", changes: "Sent to the creator",
  approve: "Approved", sales: "Sales saved", paid: "Payment confirmed", message: "Sent", report: "Sent to our team. We'll write to you.",
};

type Body = { text?: string; typed?: string; urls?: string[] };

/** Closed while there are other things to do; only the open part prints. */
function AgreementCard({ agreement: a, agreedAt }: { agreement: Agreement; agreedAt: number | null }) {
  const rows = [["Brand", a.brand], ["Creator", a.handle ? `${a.creator}, @${a.handle}` : a.creator], ["Campaign", a.title], ["To make", toPost(a.deliverables)], ["Pay", a.pay], ...(a.goLive ? [["Post by", day(a.goLive)]] : [])];
  return (
    <details className="group rounded-2xl border bg-card print:border-0">
      <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl p-5 [&::-webkit-details-marker]:hidden">
        <span><span className="block font-medium">Agreement</span><span className="block text-small text-muted-foreground">{agreedAt ? `Accepted by both sides, ${when(agreedAt)}` : "Accepting this deal means you agree to this. Read it first."}</span></span>
        <ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180 print:hidden" aria-hidden />
      </summary>
      <div className="space-y-5 border-t p-5">
        <dl className="grid gap-4 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium break-words">{v}</dd></div>)}</dl>
        <div><p className="text-small text-muted-foreground">The brief</p><p className="mt-0.5 whitespace-pre-line break-words">{a.brief}</p></div>
        <ol className="list-decimal space-y-2 pl-5">{a.clauses.map((c) => <li key={c}>{c}</li>)}</ol>
        {agreedAt && <Button variant="outline" className="print:hidden" onClick={() => print()}><FileDown /> Save as PDF</Button>}
      </div>
    </details>
  );
}

/** One deal from start to finish: the moves this side can make, then everything said and done. `cost` is what accepting takes from a brand. */
export function DealThread({ deal: d, side, cost = 0, them }: { deal: DealFull; side: Side; cost?: number; them: string }) {
  const [open, setOpen] = useState<DealAction>();
  const [text, setText] = useState("");
  const [amount, setAmount] = useState("");
  const [links, setLinks] = useState(d.posts.map((p) => p.url).join("\n"));
  const [message, setMessage] = useState("");
  const act = useAction(
    async (action: DealAction, { typed, ...body }: Body = {}) => api<void>(`/deals/${d.id}`, { method: "POST", json: { action, ...body, ...(typed !== undefined && { price: readPrice(typed) }) } }),
    (_, ...args) => DONE[args[0]],
  );
  const move = (action: DealAction, body?: Body) => act.run([action, body], () => { setOpen(undefined); setText(""); setAmount(""); });
  const can = (a: DealAction) => d.can.includes(a);
  const credit = cost ? `, ${cost} credit` : "";
  const ask = open && ASKS[open];
  const moves = (["approve", "sales", "paid", "counter", "changes", "decline", "withdraw", "cancel"] as const).filter(can);
  // Their own link, so the shop can tell which sales they brought.
  const link = d.campaign.pay === "commission" && ["agreed", "posted", "done"].includes(d.status) && d.agreement?.handle ? trackedLink(d.campaign.productUrl, d.agreement.handle) : null;
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border bg-card p-5 print:hidden" aria-label="What you can do">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p><span className="font-mono text-xl font-medium">{price(d)}</span> <span className="text-body">for {toPost(d.campaign.deliverables)}</span></p>
          <Chip tone={standing(d, side).tone}>{standing(d, side).label}</Chip>
        </div>
        {!!cost && can("accept") && <p className="mt-2 text-small text-body">Accepting or offering another price uses {cost} credit. It opens the creator&apos;s name, contact and full report, and you can write to them.</p>}
        {d.sales !== null && <p className="mt-2 text-small text-body">{inr(d.sales)} in sales reported, at {d.campaign.commission}%.</p>}
        {link && (
          <div className="mt-4 flex items-center gap-3 rounded-lg bg-subtle p-4">
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">{side === "creator" ? "Your link" : "The creator's link"}</p><p className="truncate text-small text-muted-foreground">{link}</p><p className="mt-1 text-small text-body">{side === "creator" ? "Put it in your bio or story. The brand counts sales that come through it." : `Look for this link's visits and sales in ${link.includes("play.google.com") ? "Play Console" : "Google Analytics or your shop"}.`}</p></div>
            <Button size="icon" variant="outline" aria-label="Copy the link" title="Copy the link" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy. Select the link and copy it."))}><Copy /></Button>
          </div>
        )}
        {can("posted") && (
          <form className="mt-5 space-y-3 border-t pt-5" onSubmit={(e) => { e.preventDefault(); move("posted", { urls: links.split(/\s+/).filter(Boolean) }); }}>
            <Field id="links" label={d.status === "posted" ? "Links you sent" : "Links to your posts"} hint="One on each line. In Instagram: Share, then Copy link."><Textarea id="links" required rows={Math.max(2, d.posts.length)} placeholder="https://www.instagram.com/reel/…" value={links} onChange={(e) => setLinks(e.target.value)} /></Field>
            <Button type="submit" variant={d.status === "posted" ? "outline" : "default"} loading={act.busyWith?.[0] === "posted"}>{d.status === "posted" ? "Send again" : "Send to the brand"}</Button>
          </form>
        )}
        {(can("accept") || moves.length > 0) && !open && (
          <div className="mt-5 flex flex-wrap gap-2">
            {can("accept") && <Button loading={act.busyWith?.[0] === "accept"} disabled={act.busy} onClick={() => move("accept")}>Accept{d.campaign.pay === "barter" ? "" : ` ${price(d)}`}{credit}</Button>}
            {moves.map((a) => <Button key={a} variant={a === "approve" || (a === "paid" && d.status === "done") ? "default" : a === "cancel" || a === "withdraw" || a === "decline" ? "ghost" : "outline"} loading={act.busyWith?.[0] === a} disabled={act.busy} onClick={() => (a === "counter" || a === "sales" || ASKS[a] ? setOpen(a) : move(a))}>{PLAIN[a]}</Button>)}
          </div>
        )}
        {open === "counter" && (
          <form className="mt-5 space-y-4 border-t pt-5" onSubmit={(e) => { e.preventDefault(); move("counter", { typed: amount, text }); }}>
            <Field id="amount" label="Your price, in rupees" hint={`For everything: ${toPost(d.campaign.deliverables)}`}><Input id="amount" required autoFocus inputMode="numeric" autoComplete="off" maxLength={14} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field id="why" label="Message, if you like"><Textarea id="why" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
            <div className="flex gap-2"><Button type="submit" loading={act.busy}>Send price{credit}</Button><Button type="button" variant="ghost" onClick={() => setOpen(undefined)}>Back</Button></div>
          </form>
        )}
        {open === "sales" && (
          <form className="mt-5 space-y-4 border-t pt-5" onSubmit={(e) => { e.preventDefault(); move("sales", { typed: amount }); }}>
            <Field id="sales" label="All sales from their link so far, in rupees" hint={`The creator gets ${d.campaign.commission}% of this. You can correct it until they confirm your payment.`}><Input id="sales" required autoFocus inputMode="numeric" autoComplete="off" maxLength={14} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <div className="flex gap-2"><Button type="submit" loading={act.busy}>Save sales</Button><Button type="button" variant="ghost" onClick={() => setOpen(undefined)}>Back</Button></div>
          </form>
        )}
        {ask && open && (
          <form className="mt-5 space-y-4 border-t pt-5" onSubmit={(e) => { e.preventDefault(); move(open, { text }); }}>
            <Field id="reason" label={ask.label} hint={ask.hint}><Textarea id="reason" required autoFocus rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
            <div className="flex gap-2"><Button type="submit" variant={open === "changes" ? "default" : "destructive"} loading={act.busy}>{ask.button}</Button><Button type="button" variant="ghost" onClick={() => setOpen(undefined)}>Back</Button></div>
          </form>
        )}
        {d.posts.length > 0 && (
          <ul className="mt-5 divide-y border-t">
            {d.posts.map((p) => (
              <li key={p.url} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-small">
                <a href={p.url} target="_blank" rel="noreferrer nofollow" className="focus-ring min-w-0 flex-1 basis-56 truncate rounded font-medium text-primary underline-offset-4 hover:underline">{p.url.replace("https://www.", "")}</a>
                <span className="font-mono">{p.likes === null && p.views === null ? "Numbers after our next daily reading" : [p.views !== null && `${num(p.views)} views`, p.likes !== null && `${num(p.likes)} likes`, p.comments !== null && `${num(p.comments)} comments`].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {d.agreement && <AgreementCard agreement={d.agreement} agreedAt={d.agreedAt} />}

      <section className="rounded-2xl border bg-card p-5 print:hidden" aria-label="Messages">
        <ol className="space-y-5">
          {d.messages.map((m) => {
            const mine = m.by === side;
            return (
              <li key={m.id} className={cn("flex flex-col", mine && "items-end")}>
                <p className="text-small text-muted-foreground"><span className="font-medium text-foreground">{mine ? "You" : them}</span>{m.event && ` ${m.event[0].toLowerCase()}${m.event.slice(1)}`}, {when(m.at)}</p>
                {m.text && <p className={cn("mt-1.5 max-w-[85%] rounded-2xl px-4 py-2.5 whitespace-pre-line break-words", mine ? "bg-secondary" : "bg-muted")}>{m.text}</p>}
              </li>
            );
          })}
        </ol>
        {can("message") && (
          <form className="mt-6 space-y-3 border-t pt-5" onSubmit={(e) => { e.preventDefault(); if (message.trim()) act.run(["message", { text: message }], () => setMessage("")); }}>
            <Field id="message" label={`Write to ${them}`}><Textarea id="message" rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
            <Button type="submit" disabled={!message.trim()} loading={act.busyWith?.[0] === "message"}>Send</Button>
          </form>
        )}
      </section>
      {d.reported ? <p className="text-small text-body print:hidden">A problem was reported here. Our team is looking at it.</p>
        : can("report") && open !== "report" && <Button variant="ghost" size="sm" className="print:hidden" onClick={() => { setOpen("report"); scrollTo({ top: 0, behavior: "smooth" }); }}><Flag /> Report a problem</Button>}
    </div>
  );
}
