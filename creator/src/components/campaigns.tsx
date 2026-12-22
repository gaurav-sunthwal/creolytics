"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, ExternalLink, Megaphone } from "lucide-react";
import { Channel, Chip } from "@/components/badges";
import { dealsQuery, DealRows, Due } from "@/components/deals";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, readPrice, toPost, type Lead } from "@/lib/deals";
import { day, inr, num } from "@/lib/format";
import { useHome } from "@/lib/home";
import { useRouter, useSearchParams } from "next/navigation";

// Campaigns ask for Instagram posts only (backend/app/deals.py mismatch), so this page always asks about the Instagram channel.
export const useLeads = () => useQuery({ queryKey: ["leads"], queryFn: () => api<Lead[]>("/creator/campaigns?platform=instagram") });
type Criteria = { category: string; city: string; languages: string[]; followers: number | null };
const useCriteria = (enabled: boolean) => useQuery({ queryKey: ["profile", "instagram"], queryFn: () => api<Criteria>("/creator/profile?platform=instagram"), enabled });

const PAY = { paid: "Paid", barter: "Free product", commission: "Commission" } as const;

/** Why this campaign was shown: the parts of its brief the creator's profile meets. */
function reasons(c: Lead): string {
  const r = [c.categories.length && "your category", c.cities.length && "your city", c.languages.length && "your language", (c.minFollowers || c.maxFollowers) && "your follower count"].filter(Boolean) as string[];
  return r.length ? `Matches ${r.length > 1 ? `${r.slice(0, -1).join(", ")} and ${r.at(-1)}` : r[0]}` : "Open to every creator";
}

export function Campaigns() {
  const router = useRouter();
  const view = useSearchParams().get("view") === "applied" ? "applied" : "matched";
  const query = useLeads();
  const deals = useQuery(dealsQuery);
  const applied = (deals.data ?? []).filter((d) => d.startedBy === "creator");
  const [open, setOpen] = useState<Lead>();
  return (
    <>
      <PageHeader title="Campaigns" actions={
        <Segmented label="Show" value={view} onChange={(v) => router.replace(v === "applied" ? "/campaigns?view=applied" : "/campaigns", { scroll: false })}
          options={[{ value: "matched", label: <>Matched <span className="font-mono tabular-nums text-muted-foreground">{query.data?.length ?? ""}</span></> }, { value: "applied", label: <>Applied <span className="font-mono tabular-nums text-muted-foreground">{deals.data ? applied.length : ""}</span></> }]} />
      }>
        Instagram campaigns that fit your profile. Applying is free.
      </PageHeader>
      {view === "applied" ? (
        <Loaded query={deals}>{() => applied.length ? <DealRows rows={applied} /> : <div className="rounded-2xl border bg-card"><Empty icon={Megaphone} title="No applications yet">Campaigns you apply to show up here with where each one stands.</Empty></div>}</Loaded>
      ) : (
        <Loaded query={query}>
          {(rows) => rows.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {rows.map((c) => (
                <li key={c.id} className="flex flex-col rounded-2xl border bg-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><p className="text-small font-medium text-body">{c.brand.name}</p><h2 className="mt-0.5 text-lg font-medium break-words">{c.title}</h2></div>
                    <Chip tone="accent">{PAY[c.pay]}</Chip>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-small">
                    <div><dt className="text-muted-foreground">Platform</dt><dd className="mt-0.5"><Channel platform="instagram" /></dd></div>
                    <div><dt className="text-muted-foreground">Format</dt><dd className="mt-0.5 font-medium">{toPost(c.deliverables)}</dd></div>
                    <div><dt className="text-muted-foreground">Budget</dt><dd className="mt-0.5 font-mono font-medium tabular-nums">{budget(c)}</dd></div>
                    <div><dt className="text-muted-foreground">Apply by</dt><dd className="mt-0.5 font-medium"><Due iso={c.applyBy} /></dd></div>
                  </dl>
                  <p className="mt-4 flex items-center gap-1.5 text-small text-success"><Check aria-hidden className="size-4" />{reasons(c)}</p>
                  <Button className="mt-5 self-start" variant="outline" onClick={() => setOpen(c)}>View and apply <ArrowRight /></Button>
                </li>
              ))}
            </ul>
          ) : <NoMatches />}
        </Loaded>
      )}
      {open && <Apply lead={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}

/** Says what campaigns are matched against, so an empty list has a next step. */
function NoMatches() {
  const { data: home } = useHome();
  const ig = home?.platforms.instagram;
  const live = ig?.state === "live";
  const criteria = useCriteria(live);
  if (home && !live)
    return <div className="rounded-2xl border bg-card"><Empty icon={Megaphone} title={ig?.handle ? "Your Instagram profile isn't live yet" : "Campaigns are for Instagram for now"} action={<Button asChild><Link href={ig?.handle ? "/profile" : "/settings"}>{ig?.handle ? "Finish profile" : "Connect Instagram"}</Link></Button>}>Brands post campaigns for Instagram creators who are live in Discover. YouTube channels still get direct offers.</Empty></div>;
  const c = criteria.data;
  const rows: [string, string][] = c ? [["Category", c.category || "Not set"], ["City", c.city || "Not set"], ["Languages", c.languages.join(", ") || "Not set"], ["Followers", c.followers === null ? "Not known" : num(c.followers)]] : [];
  return (
    <div className="grid gap-6 rounded-2xl border bg-card p-5 sm:p-8 md:grid-cols-[1fr_1fr] md:items-center">
      <div>
        <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><Megaphone className="size-5" strokeWidth={1.75} /></span>
        <h2 className="display text-xl">No campaigns match you right now</h2>
        <p className="mt-2 text-body">Brands choose who can apply by category, city, language and follower count. We&apos;ll notify you when a new one fits. Adding a second category or language widens your matches.</p>
        <Button asChild className="mt-5"><Link href="/profile">Edit preferences</Link></Button>
      </div>
      {!!rows.length && (
        <dl className="divide-y rounded-xl bg-subtle px-4">
          <p className="py-3 text-small font-medium">You&apos;re matched on</p>
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-3 text-small"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}
        </dl>
      )}
    </div>
  );
}

function Apply({ lead: c, onClose }: { lead: Lead; onClose: () => void }) {
  const paid = c.pay === "paid";
  const [step, setStep] = useState<"write" | "review" | "sent">("write");
  const [quote, setQuote] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ id: string; at: number }>();
  const apply = useAction(async () => api<{ id: string }>(`/creator/campaigns/${c.id}/apply?platform=instagram`, { method: "POST", json: { price: paid ? readPrice(quote) : 0, note } }));
  const review = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (paid) readPrice(quote);
      setError("");
      setStep("review");
    } catch (x) { setError((x as Error).message); }
  };
  const terms: [string, string][] = [
    ["Scope", toPost(c.deliverables)], ["Budget", budget(c)], ["Apply by", day(c.applyBy)], ...(c.goLive ? [["Post by", day(c.goLive)] as [string, string]] : []),
    ["Revisions", "The brand can ask for changes before it approves a post."], ["Payment", paid ? "Paid by the brand directly, not through Creolytics." : c.pay === "commission" ? `${c.commission}% of sales from your own link, paid by the brand.` : "You keep the product. No money is paid."],
    ["Disclosure", "Each post is labelled as an ad, for example with Instagram's paid partnership label."],
  ];
  return (
    <Dialog open onOpenChange={(o) => !o && !apply.busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto *:min-w-0 sm:max-w-xl!">
        <DialogHeader><DialogTitle className="pr-6">{step === "sent" ? "Application sent" : c.title}</DialogTitle><DialogDescription>{c.brand.name} · Instagram</DialogDescription></DialogHeader>
        {step === "sent" && sent ? (
          <div className="space-y-5">
            <p className="flex items-start gap-3 rounded-xl bg-success-soft px-4 py-3 text-success"><Check className="mt-0.5 size-5 shrink-0" />Sent to {c.brand.name} on {day(sent.at)}. You&apos;ll get a notification when they answer.</p>
            <dl className="space-y-2 text-small">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Campaign</dt><dd className="text-right font-medium">{c.title}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Your quote</dt><dd className="font-mono font-medium tabular-nums">{paid ? inr(readPrice(quote)) : PAY[c.pay]}</dd></div>
            </dl>
            <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={onClose}>Close</Button><Button asChild><Link href={`/deals/${sent.id}`}>Open application</Link></Button></div>
          </div>
        ) : step === "review" ? (
          <div className="space-y-5">
            <dl className="space-y-3 rounded-xl bg-subtle p-4 text-small">
              <div><dt className="text-muted-foreground">Your quote</dt><dd className="mt-0.5 font-mono text-base font-medium tabular-nums">{paid ? `${inr(readPrice(quote))} for ${toPost(c.deliverables)}` : PAY[c.pay]}</dd></div>
              <div><dt className="text-muted-foreground">Your pitch</dt><dd className="mt-0.5 whitespace-pre-line break-words">{note.trim() || "No note"}</dd></div>
              <div><dt className="text-muted-foreground">What {c.brand.name} sees</dt><dd className="mt-0.5">Your profile, public stats, rates and this note. Your email and phone stay hidden until you both agree.</dd></div>
            </dl>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={apply.busy} onClick={() => setStep("write")}>Edit</Button>
              <Button loading={apply.busy} onClick={() => apply.run([], (r) => { setSent({ id: r.id, at: Date.now() }); setStep("sent"); })}>Send application</Button>
            </div>
          </div>
        ) : (
          <>
            <p className="whitespace-pre-line break-words text-body">{c.brief}</p>
            <dl className="divide-y rounded-xl border text-small">{terms.map(([k, v]) => <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 px-4 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
            {c.productUrl && <a href={c.productUrl} target="_blank" rel="noreferrer nofollow" className="focus-ring inline-flex max-w-full items-center gap-1.5 rounded text-small font-medium text-primary underline-offset-4 hover:underline"><ExternalLink className="size-4 shrink-0" /><span className="truncate">{c.productUrl.replace(/^https?:\/\/(www\.)?/, "")}</span></a>}
            <form noValidate className="space-y-5 border-t pt-5" onSubmit={review}>
              {paid && <Field id="price" label="Your quote, in rupees" hint={`For everything: ${toPost(c.deliverables)}. Their budget: ${budget(c)}.`} error={error}><Input id="price" required inputMode="numeric" autoComplete="off" maxLength={14} className="max-w-60 font-mono" aria-invalid={!!error || undefined} value={quote} onChange={(e) => setQuote(e.target.value)} /></Field>}
              <Field id="note" label="Your pitch (optional)" hint="Why you fit, and links to similar work. Leave out phone and email: the brand gets them when you both agree."><Textarea id="note" maxLength={2000} rows={4} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <div className="flex justify-end"><Button type="submit">Review application</Button></div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
