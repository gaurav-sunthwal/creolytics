"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleAlert, CircleDot, Copy, ExternalLink, FileDown, Flag, Mail } from "lucide-react";
import { toast } from "sonner";
import { Channel, Chip } from "@/components/badges";
import { Due, feeLabel, NextUp } from "@/components/deals";
import { Field } from "@/components/field";
import { Loaded } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, price, readPrice, standing, toPost, trackedLink, type Brand, type DealAction, type DealFull } from "@/lib/deals";
import { day, inr, num, when } from "@/lib/format";
import type { Platform } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { checkLinks, linkExample, nextStep, slots } from "@/lib/work";

type Full = DealFull & { brand: Brand; platform: Platform };
type Body = { text?: string; typed?: string; urls?: string[] };
const DONE: Partial<Record<DealAction, string>> = {
  accept: "Offer accepted", counter: "Your price was sent", decline: "Offer declined", withdraw: "Taken back", cancel: "Deal cancelled",
  paid: "Payment recorded", message: "Message sent", report: "Sent to our team. We'll write to you.",
};

const card = "rounded-2xl border bg-card";
const heading = "display text-[19px] leading-snug";

export function DealView({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["deal", id], queryFn: () => api<Full>(`/deals/${encodeURIComponent(id)}`), refetchInterval: 30_000 });
  return (
    <>
      <Link href="/deals" className="focus-ring touch-target mb-5 inline-flex items-center gap-1.5 rounded text-small font-medium text-body hover:text-foreground print:hidden"><ArrowLeft className="size-4" /> Deals</Link>
      <Loaded query={query}>{(d) => <Deal d={d} />}</Loaded>
    </>
  );
}

function Deal({ d }: { d: Full }) {
  const platform = d.platform;
  const s = standing(d, "creator");
  const n = nextStep({ ...d, unread: false });
  const { act, can } = useMoves(d);
  const working = ["agreed", "posted", "done"].includes(d.status);
  return (
    <>
      <header className="mb-6 print:hidden">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small"><span className="font-medium text-foreground">{d.brand.name}</span><Channel platform={platform} /></p>
        <div className="mt-1.5 flex flex-wrap items-start justify-between gap-3">
          <h1 className="display min-w-0 text-[clamp(1.6rem,1.3rem+1vw,2.2rem)] leading-tight [overflow-wrap:anywhere]">{d.campaign.title}</h1>
          <Chip tone={s.tone} className="mt-2">{s.label}</Chip>
        </div>
      </header>

      <dl className={cn(card, "mb-6 grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0 print:hidden")}>
        <div className="p-5">
          <dt className="text-small text-muted-foreground">{feeLabel(d)}</dt>
          <dd className="mt-1 font-mono text-[28px] leading-none font-medium tabular-nums">{price(d)}</dd>
          <dd className="mt-2 text-small text-body">for {toPost(d.campaign.deliverables)}</dd>
        </div>
        <div className="p-5">
          <dt className="text-small text-muted-foreground">Post by</dt>
          <dd className="mt-1.5 text-lg font-medium"><Due iso={d.campaign.goLive} done={n.who !== "you" || d.status === "done"} /></dd>
          {!d.campaign.goLive && <dd className="mt-1 text-small text-body">Agree a date with the brand in messages.</dd>}
        </div>
        <div className="p-5">
          <dt className="text-small text-muted-foreground">Next step</dt>
          <dd className="mt-1.5"><NextUp row={{ ...d, unread: false }} /></dd>
          <dd className="mt-1 text-small text-body">{n.text}</dd>
        </div>
      </dl>

      <div className="grid items-start gap-6 *:min-w-0 lg:grid-cols-[minmax(0,1fr)_340px] print:block">
        <div className="space-y-6 print:hidden">
          {d.status === "offered" && <Offer key={d.turn} d={d} act={act} can={can} />}
          {working && <Deliverables d={d} platform={platform} />}
          {working && <Payment d={d} act={act} can={can} />}
          <Button asChild variant="outline"><Link href={`/messages?deal=${d.id}`}>Open conversation</Link></Button>
        </div>
        <aside className="space-y-6">
          {d.agreement && <Agreement d={d} />}
          {d.brand.contact && (
            <section className={cn(card, "p-5 print:hidden")}>
              <h2 className={heading}>Brand contact</h2>
              <p className="mt-3 font-medium">{d.brand.contact.name}</p>
              <a href={`mailto:${d.brand.contact.email}`} className="focus-ring mt-1 flex items-center gap-2 rounded text-primary underline-offset-4 hover:underline"><Mail className="size-4 shrink-0" /><span className="truncate">{d.brand.contact.email}</span></a>
            </section>
          )}
          <Brief d={d} />
          {(can("cancel") || can("report") || d.reported) && <OtherActions d={d} act={act} can={can} />}
        </aside>
      </div>
    </>
  );
}

type Act = ReturnType<typeof useAction<[DealAction, Body?], void>>;
type Moves = { d: Full; act: Act; can: (a: DealAction) => boolean };

function Confirm({ open, onOpenChange, title, children, button, tone = "default", busy, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; children: React.ReactNode; button: string; tone?: "default" | "destructive"; busy: boolean; onConfirm: () => void;
}) {
  const back = useRef<HTMLElement | null>(null); // Focus goes back to the button that opened it.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={() => { back.current = document.activeElement as HTMLElement | null; }} onCloseAutoFocus={(e) => { if (back.current?.isConnected) { e.preventDefault(); back.current.focus(); } }}>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{children}</DialogDescription></DialogHeader>
        <DialogFooter className="gap-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>Go back</Button><Button variant={tone} loading={busy} onClick={onConfirm}>{button}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Offer({ d, act, can }: Moves) {
  const [mode, setMode] = useState<"accept" | "counter" | "decline" | "withdraw">();
  const [amount, setAmount] = useState("");
  const [text, setText] = useState("");
  const close = () => setMode(undefined);
  const mine = d.turn === "creator";
  return (
    <section className={cn(card, "@container p-5 sm:p-6")} aria-labelledby="offer-h">
      <h2 id="offer-h" className={heading}>{mine ? "Respond to the offer" : "Waiting for the brand"}</h2>
      <p className="mt-1 text-body">{mine
        ? `${d.brand.name} proposes ${price(d)} for ${toPost(d.campaign.deliverables)}. Read the agreement before you accept.`
        : `${d.brand.name} is reviewing ${d.startedBy === "creator" ? "your application" : "your price"} of ${price(d)}. You'll get a notification when they answer.`}</p>
      {mine && (
        <ul className="mt-5 grid gap-3 @min-[39rem]:grid-cols-3">
          {can("accept") && <li className="rounded-xl border p-4"><Button className="w-full" loading={act.busyWith?.[0] === "accept"} disabled={act.busy} onClick={() => setMode("accept")}>Accept {d.campaign.pay === "barter" ? "" : price(d)}</Button><p className="mt-2 text-small text-body">You agree to the terms. Then you post.</p></li>}
          {can("counter") && <li className="rounded-xl border p-4"><Button variant="outline" className="w-full" disabled={act.busy} onClick={() => setMode("counter")}>Propose another fee</Button><p className="mt-2 text-small text-body">The brand gets your price and decides.</p></li>}
          {can("decline") && <li className="rounded-xl border p-4"><Button variant="ghost" className="w-full" disabled={act.busy} onClick={() => setMode("decline")}>Decline</Button><p className="mt-2 text-small text-body">Ends this deal. The brand is told.</p></li>}
        </ul>
      )}
      {!mine && can("withdraw") && <Button variant="ghost" className="mt-4" onClick={() => setMode("withdraw")}>Withdraw</Button>}
      {mode === "counter" && (
        <form className="mt-5 space-y-4 border-t pt-5" onSubmit={(e) => { e.preventDefault(); act.run(["counter", { typed: amount, text }], () => { close(); setAmount(""); setText(""); }); }}>
          <Field id="amount" label="Your fee, in rupees" hint={`For everything: ${toPost(d.campaign.deliverables)}. Campaign budget: ${budget(d.campaign)}.`}><Input id="amount" required autoFocus inputMode="numeric" autoComplete="off" maxLength={14} className="max-w-60 font-mono" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field id="why" label="Note to the brand (optional)"><Textarea id="why" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <div className="flex gap-2"><Button type="submit" loading={act.busy}>Send price</Button><Button type="button" variant="ghost" onClick={close}>Back</Button></div>
        </form>
      )}
      <Confirm open={mode === "accept"} onOpenChange={(o) => !o && close()} busy={act.busy}
        title="Accept this offer?" button="Accept offer" onConfirm={() => act.run(["accept"], close)}>
        You agree to {toPost(d.campaign.deliverables)} for {price(d)} with {d.brand.name} on {d.campaign.title}. The agreement will take effect immediately.
      </Confirm>
      <Confirm open={mode === "decline" || mode === "withdraw"} onOpenChange={(o) => !o && close()} busy={act.busy} tone="destructive"
        title={mode === "decline" ? "Decline this offer?" : "Withdraw from this deal?"} button={mode === "decline" ? "Decline offer" : "Withdraw"}
        onConfirm={() => act.run([mode!], close)}>
        {d.brand.name} is told, and the deal moves to Finished. This can&apos;t be undone.
      </Confirm>
    </section>
  );
}

/** One row per piece of work. The API takes every link at once, so one button sends them all. */
function Deliverables({ d, platform }: { d: Full; platform: Platform }) {
  const queries = useQueryClient();
  const names = slots(d.campaign.deliverables, platform);
  const sent = d.posts.map((p) => p.url);
  const rowsCount = Math.max(names.length, sent.length);
  const [links, setLinks] = useState(() => Array.from({ length: rowsCount }, (_, i) => sent[i] ?? ""));
  const [touched, setTouched] = useState(false);
  const errors = checkLinks(links, platform);
  const editable = d.can.includes("posted");
  const sentAt = [...d.messages].reverse().find((m) => m.event === "Sent the post")?.at;
  const changed = links.map((l) => l.trim()).filter(Boolean).join() !== sent.join();
  const send = useMutation({
    mutationFn: (urls: string[]) => api<void>(`/deals/${d.id}`, { method: "POST", json: { action: "posted", urls } }),
    onSuccess: () => { void queries.invalidateQueries(); toast.success("Links sent to the brand"); },
  });
  const filled = links.filter((l) => l.trim()).length;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!filled || errors.some(Boolean)) return;
    send.mutate(links.map((l) => l.trim()).filter(Boolean));
  };
  return (
    <section className={cn(card, "p-5 sm:p-6")} aria-labelledby="work-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="work-h" className={heading}>Deliverables</h2>
        <p className="text-small text-body tabular-nums">{Math.min(sent.length, names.length)} of {names.length} sent</p>
      </div>
      {sentAt && <p className="mt-1 flex items-center gap-1.5 text-small text-success"><Check className="size-4" /> Sent to the brand {when(sentAt)}{d.status === "agreed" && " · the brand asked for changes since"}</p>}
      <form noValidate onSubmit={submit} className="mt-4">
        <ol className="divide-y border-y">
          {links.map((value, i) => {
            const post = d.posts.find((p) => p.url === value.trim());
            const error = (touched || value.trim()) && errors[i];
            const id = `link-${i}`;
            return (
              <li key={i} className="grid gap-x-4 gap-y-2 py-4 sm:grid-cols-[9rem_1fr]">
                <label htmlFor={id} className="flex items-center gap-2 pt-2.5 text-sm font-medium sm:items-start">
                  {post ? <Check aria-hidden className="size-4 text-success" /> : <CircleDot aria-hidden className="size-4 text-muted-foreground" />}
                  {names[i] ?? `Extra link ${i - names.length + 1}`}
                  <span className="sr-only">{post ? ", sent" : ", not sent"}</span>
                </label>
                <div className="min-w-0">
                  {editable ? (
                    <Input id={id} type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder={linkExample(platform)} value={value} disabled={send.isPending}
                      aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-e` : undefined} onChange={(e) => setLinks(links.map((l, n) => (n === i ? e.target.value : l)))} />
                  ) : value ? (
                    <a href={value} target="_blank" rel="noreferrer nofollow" className="focus-ring inline-flex max-w-full items-center gap-1.5 rounded pt-2.5 text-primary underline-offset-4 hover:underline"><span className="truncate">{value.replace(/^https:\/\/(www\.)?/, "")}</span><ExternalLink className="size-3.5 shrink-0" /></a>
                  ) : <p className="pt-2.5 text-body">Not sent</p>}
                  {error && <p id={`${id}-e`} role="alert" className="mt-1.5 text-small text-destructive">{error}</p>}
                  {post && <p className="mt-1.5 font-mono text-small text-body tabular-nums">{post.views === null && post.likes === null ? "Numbers appear after our next daily reading" : [post.views !== null && `${num(post.views)} views`, post.likes !== null && `${num(post.likes)} likes`, post.comments !== null && `${num(post.comments)} comments`].filter(Boolean).join(" · ")}</p>}
                </div>
              </li>
            );
          })}
        </ol>
        {editable && (
          <div className="mt-4 space-y-3">
            {send.error && <p role="alert" className="flex gap-2 rounded-xl bg-destructive-soft px-4 py-3 text-small text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0" />{send.error.message} Your links are still here, so you can try again.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" loading={send.isPending} disabled={!changed && !!sent.length}>{send.error ? "Try again" : sent.length ? "Send updated links" : filled < names.length && filled ? `Send ${filled} of ${names.length} links` : "Send to the brand"}</Button>
              {links.length < 20 && <Button type="button" variant="ghost" size="sm" onClick={() => setLinks([...links, ""])}>Add another link</Button>}
            </div>
            <p className="text-small text-muted-foreground">In {platform === "youtube" ? "YouTube: Share, then Copy link" : "Instagram: tap Share, then Copy link"}. Sending tells the brand your work is ready to check.</p>
          </div>
        )}
      </form>
      {d.campaign.pay === "commission" && d.agreement?.handle && <TrackedLink url={trackedLink(d.campaign.productUrl, d.agreement.handle, platform)} />}
    </section>
  );
}

function TrackedLink({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <div className="mt-5 flex items-center gap-3 rounded-xl bg-subtle p-4">
      <div className="min-w-0 flex-1"><p className="text-sm font-medium">Your sales link</p><p className="truncate text-small text-muted-foreground">{url}</p><p className="mt-1 text-small text-body">Put it in your bio or story. The brand counts sales that come through it.</p></div>
      <Button size="icon" variant="outline" aria-label="Copy your sales link" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy. Select the link and copy it."))}><Copy /></Button>
    </div>
  );
}

/** Kept apart from the work: a post can be approved and still unpaid, or paid before it's approved. */
function Payment({ d, act, can }: Moves) {
  const [open, setOpen] = useState(false);
  const commission = d.campaign.pay === "commission";
  if (d.campaign.pay === "barter")
    return <section className={cn(card, "p-5 sm:p-6")}><h2 className={heading}>Payment</h2><p className="mt-1 text-body">Paid in product. There is no money to record.</p></section>;
  return (
    <section className={cn(card, "p-5 sm:p-6")} aria-labelledby="pay-h">
      <h2 id="pay-h" className={heading}>Payment</h2>
      <p className="mt-1 text-body">{d.brand.name} pays you directly. Creolytics doesn&apos;t hold or send money; you record it here once it reaches your account.</p>
      <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-subtle p-4 sm:grid-cols-3">
        <div><dt className="text-small text-muted-foreground">{commission ? "Your share" : "Agreed total"}</dt><dd className="mt-1 font-mono text-lg font-medium tabular-nums">{d.price ? inr(d.price) : "Not known yet"}</dd></div>
        <div><dt className="text-small text-muted-foreground">Received</dt><dd className="mt-1 font-mono text-lg font-medium tabular-nums">{d.paidAt ? inr(d.price) : inr(0)}</dd></div>
        <div className="col-span-2 sm:col-span-1"><dt className="text-small text-muted-foreground">Status</dt><dd className="mt-1.5">{d.paidAt ? <Chip tone="good" icon={Check}>Received · recorded {day(d.paidAt)}</Chip> : <Chip tone="grey">Not recorded yet</Chip>}</dd></div>
      </dl>
      {commission && <p className="mt-3 text-small text-body">{d.sales === null ? "The brand hasn't reported sales from your link yet." : `${inr(d.sales)} in sales reported, at ${d.campaign.commission}%.`}</p>}
      {can("paid") && (
        <>
          <Button variant={d.status === "done" ? "default" : "outline"} className="mt-4" onClick={() => setOpen(true)}>Record {inr(d.price)} as received</Button>
          <Confirm open={open} onOpenChange={setOpen} busy={act.busyWith?.[0] === "paid"} title={`Record ${inr(d.price)} as received?`} button="Yes, I've been paid"
            onConfirm={() => act.run(["paid"], () => setOpen(false))}>
            {d.brand.name} sees that you confirmed the payment. This can be recorded once and can&apos;t be undone, so check your account first.
          </Confirm>
        </>
      )}
    </section>
  );
}

function useMoves(d: Full) {
  const act = useAction<[DealAction, Body?], void>(
    async (action, { typed, ...body } = {}) => api<void>(`/deals/${d.id}`, { method: "POST", json: { action, ...body, ...(typed !== undefined && { price: readPrice(typed) }) } }),
    (_, action) => DONE[action] ?? "Saved",
  );
  const can = (a: DealAction) => d.can.includes(a);
  return { act, can };
}

export function OfferReview({ id }: { id: string }) {
  const query = useQuery({
    queryKey: ["deal-summary", id],
    queryFn: () => api<Full>(`/deals/${encodeURIComponent(id)}?summary=true`),
    staleTime: 0,
  });
  return <Loaded query={query} skeleton={<p role="status">Loading offer…</p>}>{d => <Review d={d} />}</Loaded>;
}

function Review({ d }: { d: Full }) {
  const moves = useMoves(d);
  return <div className="space-y-4">
    {d.status === "offered" ? <Offer key={d.turn} d={d} {...moves} /> :
      <p role="status" className="rounded-xl bg-secondary p-4 text-primary">{standing(d, "creator").label} · {price(d)}</p>}
    {d.agreement && <Agreement d={d} />}
    <Brief d={d} />
    <Button asChild variant="outline" className="w-full"><Link href={`/deals/${d.id}`}>Open full deal</Link></Button>
  </div>;
}

function Agreement({ d }: { d: Full }) {
  const a = d.agreement!;
  const [open, setOpen] = useState(false);
  const rows = [["Brand", a.brand], ["Creator", a.handle ? `${a.creator}, @${a.handle}` : a.creator], ["Campaign", a.title], ["To make", toPost(a.deliverables)], ["Fee", a.pay], ...(a.goLive ? [["Post by", day(a.goLive)]] : [])];
  const pdf = () => { setOpen(true); setTimeout(() => print(), 50); }; // The terms must be open for the browser to print them.
  return (
    <section className={cn(card, "p-5 print:border-0 print:p-0")} aria-labelledby="ag-h">
      <div className="flex items-start justify-between gap-3">
        <div><h2 id="ag-h" className={heading}>Agreement</h2><p className="mt-0.5 text-small text-body">{d.agreedAt ? `Accepted by both sides ${when(d.agreedAt)}` : "Draft. Accepting the offer means you agree to this."}</p></div>
        {d.agreedAt && <Chip tone="good" icon={Check}>Signed</Chip>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 print:hidden">
        <Button variant="outline" size="sm" aria-expanded={open} aria-controls="terms" onClick={() => setOpen(!open)}>{open ? "Hide terms" : "Read terms"}</Button>
        {d.agreedAt && <Button variant="outline" size="sm" onClick={pdf}><FileDown /> Save as PDF</Button>}
      </div>
      {open && (
        <div id="terms" className="mt-5 space-y-5 border-t pt-5">
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 print:grid-cols-2">{rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium break-words">{v}</dd></div>)}</dl>
          <div><p className="text-small text-muted-foreground">The brief</p><p className="mt-0.5 whitespace-pre-line break-words">{a.brief}</p></div>
          <ol className="list-decimal space-y-2 pl-5 text-body">{a.clauses.map((c) => <li key={c}>{c}</li>)}</ol>
        </div>
      )}
    </section>
  );
}

/** What the brand first asked for. The agreed fee can differ from this budget; this keeps the original. */
function Brief({ d }: { d: Full }) {
  const c = d.campaign;
  const rows: [string, string][] = [["Original budget", budget(c)], ["Asked for", toPost(c.deliverables)], ["Applications closed", day(c.applyBy)], ...(c.goLive ? [["Posting date", day(c.goLive)] as [string, string]] : [])];
  return (
    <section className={cn(card, "p-5 print:hidden")} aria-labelledby="brief-h">
      <h2 id="brief-h" className={heading}>Original brief</h2>
      <p className="mt-2 line-clamp-6 whitespace-pre-line break-words text-small text-body">{c.brief}</p>
      <dl className="mt-4 space-y-2.5 border-t pt-4">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 text-small"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium tabular-nums">{v}</dd></div>)}</dl>
      {c.productUrl && <a href={c.productUrl} target="_blank" rel="noreferrer nofollow" className="focus-ring mt-4 inline-flex max-w-full items-center gap-1.5 rounded text-small font-medium text-primary underline-offset-4 hover:underline"><ExternalLink className="size-4 shrink-0" /><span className="truncate">{c.productUrl.replace(/^https?:\/\/(www\.)?/, "")}</span></a>}
    </section>
  );
}

function OtherActions({ d, act, can }: Moves) {
  const [mode, setMode] = useState<"cancel" | "report">();
  const [text, setText] = useState("");
  const ask = mode === "cancel"
    ? { label: "Why are you cancelling?", hint: `${d.brand.name} sees this. Either side can cancel before the posts are sent.`, button: "Cancel the deal" }
    : { label: "What went wrong?", hint: "Only our team reads this. They can then read this deal's messages.", button: "Send to our team" };
  return (
    <section className={cn(card, "p-5 print:hidden")}>
      <h2 className="text-sm font-medium">Other actions</h2>
      {d.reported && <p className="mt-2 text-small text-body">You reported a problem here. Our team is looking at it.</p>}
      {!mode && (
        <div className="mt-3 flex flex-wrap gap-2">
          {can("cancel") && <Button variant="destructive" size="sm" onClick={() => setMode("cancel")}>Cancel deal</Button>}
          {can("report") && <Button variant="ghost" size="sm" onClick={() => setMode("report")}><Flag /> Report a problem</Button>}
        </div>
      )}
      {mode && (
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); act.run([mode, { text }], () => { setMode(undefined); setText(""); }); }}>
          <Field id="reason" label={ask.label} hint={ask.hint}><Textarea id="reason" required autoFocus rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
          <div className="flex gap-2"><Button type="submit" size="sm" variant={mode === "cancel" ? "destructive" : "default"} loading={act.busy}>{ask.button}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setMode(undefined)}>Back</Button></div>
        </form>
      )}
    </section>
  );
}
