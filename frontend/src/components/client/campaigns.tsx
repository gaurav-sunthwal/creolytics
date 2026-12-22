"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Megaphone, Plus } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Chip, QualityBadge, type Tone } from "@/components/badges";
import { useCategories } from "@/components/client/filters";
import { BulkOffer } from "@/components/client/bulk-offer";
import { CampaignPlanner } from "@/components/client/campaign-planner";
import { CampaignReport } from "@/components/client/campaign-report";
import { Contact } from "@/components/client/unlock";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { Brief, DealThread } from "@/components/deal";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CITIES, LANGUAGES } from "@/config/options";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { budget, price, readPrice, standing, toPost, type Campaign, type DealFull, type DealRow, type Deliverables } from "@/lib/deals";
import { ago, count, day, num } from "@/lib/format";
import type { ClientCreator } from "@/types";

import { useCampaigns, type OwnCampaign } from "./use-campaigns";

type Row = DealRow & { creator: ClientCreator };
const STATUS: Record<Campaign["status"], [string, Tone]> = { open: ["Open to creators", "good"], private: ["Private", "accent"], closed: ["Closed", "grey"], ended: ["Past its last day", "grey"] };

/** One page: the list, one campaign, its form, or one deal, picked by the address so links from notifications work. */
export function Campaigns() {
  const params = useSearchParams();
  const deal = params.get("deal"), id = params.get("id");
  if (deal) return <BrandDeal key={deal} id={deal} />;
  if (id === "new") return <CampaignForm />;
  return id ? <Detail key={id} id={id} editing={params.has("edit")} /> : <List />;
}

const Back = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="focus-ring touch-target mb-4 inline-flex items-center gap-1.5 rounded text-small font-medium text-body hover:text-foreground"><ArrowLeft className="size-4" /> {children}</Link>
);

function List() {
  const params = useSearchParams();
  const router = useRouter();
  const value = params.get("filter");
  const filter = value === "waiting" || value === "active" || value === "closed" ? value : "all";
  const setFilter = (v: string) => router.replace(v === "all" ? "/app/campaigns" : `/app/campaigns?filter=${v}`, { scroll: false });
  const query = useCampaigns();
  const add = <Button asChild><Link href="/app/campaigns?id=new"><Plus /> New campaign</Link></Button>;
  return (
    <>
      <PageHeader title="Campaigns" actions={query.data?.length ? add : undefined}>Manage briefs, applications and creator offers.</PageHeader>
      <Loaded query={query}>
        {(all) => {
          if (!all.length) return <Panel><Empty icon={Megaphone} title="No campaigns yet" action={add}>Post a brief for free. Accepting an application or sending an offer may use a credit.</Empty></Panel>;
          const rows = all.filter(c => {
            if (filter === "waiting") return c.waiting > 0;
            const ended = c.status === "closed" || c.status === "ended";
            return filter === "all" || (filter === "closed" ? ended : !ended);
          });
          return <Panel>
            <div className="border-b px-3 py-3 sm:px-5">
              <Segmented label="Show campaigns" value={filter} onChange={setFilter} className="max-w-full flex-wrap" options={[
                { value: "all", label: "All" }, { value: "waiting", label: "Needs reply" },
                { value: "active", label: "Active" }, { value: "closed", label: "Closed" },
              ]} />
            </div>
            {rows.length ? (
              <ul className="divide-y">
                {rows.map((c) => {
                  const total = Object.values(c.deals).reduce((a, b) => a + b, 0);
                  return (
                    <li key={c.id}>
                      <Link href={`/app/campaigns?id=${c.id}`} className="focus-ring flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-subtle">
                        <span className="min-w-0 flex-1 basis-64"><span className="block truncate font-medium">{c.title}</span><span className="block text-small text-muted-foreground">{toPost(c.deliverables)}, {budget(c)}</span><span className="text-small text-muted-foreground">Apply by {day(c.applyBy)}</span></span>
                        <span className="flex flex-wrap items-center gap-3 text-small">{c.waiting > 0 && <Chip tone="warn">{c.waiting} waiting for you</Chip>}<span className="text-body">{count(total, "creator")}</span><Chip tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Chip></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <Empty title={filter === "waiting" ? "No replies needed" : "No campaigns in this view"} action={<Button variant="outline" onClick={() => setFilter("all")}>Show all campaigns</Button>} />}
          </Panel>;
        }}
      </Loaded>
    </>
  );
}

function Detail({ id, editing }: { id: string; editing: boolean }) {
  const query = useCampaigns();
  const deals = useQuery({ queryKey: ["deals", id], queryFn: () => api<Row[]>("/deals", { query: { campaign: id } }) });
  const close = useAction(() => api<void>(`/campaigns/${id}/close`, { method: "POST" }), () => ({ title: "Campaign closed", description: "Nobody new can apply. Deals you already have carry on." }));
  return (
    <Loaded query={query}>
      {(all) => {
        const c = all.find((x) => x.id === id);
        if (!c) return <Panel><Empty title="We can't find this campaign" action={<Button asChild variant="outline"><Link href="/app/campaigns">All campaigns</Link></Button>} /></Panel>;
        if (editing) return <CampaignForm campaign={c} />;
        const reopen = c.status === "closed" || c.status === "ended";
        const fits = [c.categories.join(", "), c.cities.join(", "), c.languages.join(", "), c.minFollowers && `${num(c.minFollowers)} followers or more`, c.maxFollowers && `${num(c.maxFollowers)} followers or fewer`].filter(Boolean);
        return (
          <>
            <Back href="/app/campaigns">Campaigns</Back>
            <PageHeader title={c.title} actions={!c.closedReason && <><Button asChild variant="outline"><Link href={`/app/campaigns?id=${id}&edit`}>{reopen ? "Open again" : "Edit brief"}</Link></Button>{c.status !== "closed" && <Button variant="ghost" loading={close.busy} onClick={() => close.run([])}>Close</Button>}</>} />
            {c.closedReason && <p className="mb-5 rounded-2xl bg-warning-soft px-5 py-4 text-warning">Our team closed this campaign: {c.closedReason}</p>}
            <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-[1fr_340px]">
              <Panel title="Creators" actions={<div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm"><Link href={`/app/messages?campaign=${c.id}`}>Messages</Link></Button>
                {c.status !== "closed" && <BulkOffer campaign={c} />}
              </div>}>
                <Loaded query={deals}>
                  {(rows) => rows.length ? (
                    <ul className="divide-y border-t">
                      {rows.map((d) => {
                        const s = standing(d, "brand");
                        return (
                          <li key={d.id}>
                            <Link href={`/app/messages?deal=${d.id}`} className="focus-ring flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-5 py-4 transition-colors hover:bg-subtle">
                              <span className="flex min-w-0 flex-1 basis-60 items-center gap-3"><Avatar name={d.creator.name} src={d.creator.avatar} /><span className="min-w-0"><span className="block truncate font-medium">{d.creator.name}</span><span className="block truncate text-small text-muted-foreground">{[d.creator.city, `${num(d.creator.followers)} followers`].filter(Boolean).join(", ")}</span></span></span>
                              <span className="flex flex-wrap items-center gap-3">{d.unread && <Chip tone="accent">New</Chip>}<QualityBadge score={d.creator.qualityScore} /><span className="font-mono text-sm">{price(d)}</span><Chip tone={s.tone}>{s.label}</Chip></span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : <Empty title="Nobody here yet">{c.status === "open" ? "Creators who fit can see this campaign now. You can also send offers yourself." : "Press Offer to many, or send one from a creator's profile. Look for \"Takes offers here\" in Discover."}</Empty>}
                </Loaded>
              </Panel>
              <Panel title="The brief" actions={<Chip tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Chip>}>
                <div className="space-y-4 px-5 pb-5"><Brief campaign={c} /><div><p className="text-small text-muted-foreground">Who can apply</p><p className="mt-0.5">{fits.length ? fits.join(". ") : "Any creator"}</p></div></div>
              </Panel>
            </div>
            <div className="mt-5 space-y-5"><CampaignPlanner campaignId={c.id} /><CampaignReport campaignId={c.id} /></div>
          </>
        );
      }}
    </Loaded>
  );
}

function BrandDeal({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["deal", id], queryFn: () => api<DealFull & { creator: ClientCreator; cost: number }>(`/deals/${encodeURIComponent(id)}`), refetchInterval: 30_000 });
  const { openProfile, overlays } = useCreatorActions();
  return (
    <>
      <Loaded query={query}>
        {(d) => {
          const c = d.creator;
          return (
            <>
              <Back href={`/app/campaigns?id=${d.campaign.id}`}>{d.campaign.title}</Back>
              <PageHeader title={c.name}>{[c.category, c.city, `${num(c.followers)} followers`].filter(Boolean).join(", ")}</PageHeader>
              <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-[1fr_340px]">
                <div className="space-y-4">
                  <Button asChild className="print:hidden"><Link href={`/app/messages?deal=${d.id}`}>Open conversation</Link></Button>
                  <DealThread key={d.posts.length} deal={d} side="brand" cost={d.cost} />
                </div>
                <div className="space-y-5 print:hidden">
                  <Panel title="The creator">
                    <div className="space-y-4 px-5 pb-5">
                      <dl className="grid grid-cols-2 gap-4">{[["Usual reel views", num(c.medianViews ?? c.avgReelViews)], ["Score", c.qualityScore ?? "Not scored"]].map(([k, v]) => <div key={k}><dt className="text-small text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>)}</dl>
                      {c.unlocked && <Contact creator={c} />}
                      <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => openProfile(c.id)}>See profile</Button>{c.unlocked && c.statsAt && <Button asChild size="sm" variant="outline"><Link href={`/app/creator/${c.id}`}>Full report</Link></Button>}</div>
                    </div>
                  </Panel>
                  <Panel title="The brief"><div className="px-5 pb-5"><Brief campaign={d.campaign} /></div></Panel>
                  {d.price > 0 && ["offered", "agreed"].includes(d.status) && <p className="px-1 text-small text-body">You pay the creator directly. Agree when and how in the messages. Started {ago(d.createdAt).toLowerCase()}, {day(d.createdAt)}.</p>}
                </div>
              </div>
            </>
          );
        }}
      </Loaded>
      {overlays}
    </>
  );
}

// The form -------------------------------------------------------------------------------------------------------------

const MAKE = [["reel", "Reels"], ["story", "Stories"], ["post", "Photo posts"]] as const;
const text = (n: number | null | undefined) => (n ? String(n) : "");

function Picks({ legend, hint, options, value, onChange }: { legend: string; hint: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      <p className="mb-2 text-small text-muted-foreground">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {[...new Set([...options, ...value])].map((o) => {
          const on = value.includes(o);
          return <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])} className="focus-ring touch-target min-h-9 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover aria-pressed:bg-primary aria-pressed:text-white">{o}</button>;
        })}
      </div>
    </fieldset>
  );
}

function CampaignForm({ campaign: c }: { campaign?: OwnCampaign }) {
  const router = useRouter();
  const categories = useCategories();
  const [f, setF] = useState({
    title: c?.title ?? "", brief: c?.brief ?? "", productUrl: c?.productUrl ?? "", pay: c?.pay ?? "paid", commission: text(c?.commission ?? 10), budgetMin: text(c?.budgetMin), budgetMax: text(c?.budgetMax), categories: c?.categories ?? [], cities: c?.cities ?? [],
    languages: c?.languages ?? [], minFollowers: text(c?.minFollowers), maxFollowers: text(c?.maxFollowers), applyBy: c?.applyBy ?? "", goLive: c?.goLive ?? "", status: c?.status === "private" ? "private" as const : "open" as const,
  });
  const [make, setMake] = useState<Record<string, string>>({ reel: text(c?.deliverables.reel ?? (c ? 0 : 1)), story: text(c?.deliverables.story), post: text(c?.deliverables.post) });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const save = useAction(
    async () => {
      const deliverables: Deliverables = Object.fromEntries(Object.entries(make).filter(([, v]) => +v > 0).map(([k, v]) => [k, +v]));
      if (!Object.keys(deliverables).length) throw new Error("Say what the creator should make: at least one reel, story or photo post.");
      const paid = f.pay === "paid";
      const min = paid && f.budgetMin ? readPrice(f.budgetMin) : null, max = paid ? readPrice(f.budgetMax) : null;
      if (min && max && min > max) throw new Error("The lowest price is above the highest.");
      const share = f.pay === "commission";
      if (share && !f.productUrl) throw new Error("Add the product link. Each creator gets their own version of it, so you can count their sales.");
      const from = f.minFollowers ? +f.minFollowers : null, to = f.maxFollowers ? +f.maxFollowers : null;
      if (from && to && from > to) throw new Error("The follower range is the wrong way round.");
      const json = { ...f, productUrl: f.productUrl && !/^https?:\/\//i.test(f.productUrl) ? `https://${f.productUrl}` : f.productUrl, deliverables, commission: share ? +f.commission : null, budgetMin: min, budgetMax: max, minFollowers: from, maxFollowers: to, goLive: f.goLive || null };
      return api<Campaign>(c ? `/campaigns/${c.id}` : "/campaigns", { method: c ? "PUT" : "POST", json });
    },
    (r) => ({ title: c ? "Campaign saved" : "Campaign posted", description: r.status === "open" ? "Creators who fit can see it and apply." : "Only creators you send an offer to can see it." }),
  );
  const back = c ? `/app/campaigns?id=${c.id}` : "/app/campaigns";
  return (
    <div className="max-w-3xl">
      <Back href={back}>{c ? c.title : "Campaigns"}</Back>
      <PageHeader title={c ? "Edit campaign" : "New campaign"}>Set deliverables, payment and dates. Choose who can see the brief before posting.</PageHeader>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.run([], (r) => router.push(`/app/campaigns?id=${r.id}`)); }}>
        <Panel title="Brief and deliverables">
          <div className="space-y-5 px-5 pb-5">
            <Field id="title" label="Title"><Input id="title" required minLength={3} maxLength={100} placeholder="Summer kurta launch" value={f.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field id="brief" label="What should creators know?" hint="The product, what to show and say, and what to avoid. Leave out emails, phone numbers and links."><Textarea id="brief" required minLength={20} maxLength={3000} rows={6} value={f.brief} onChange={(e) => set({ brief: e.target.value })} /></Field>
            <Field id="link" label="Product link, if there is one"><Input id="link" inputMode="url" autoCapitalize="none" maxLength={490} placeholder="yourshop.in/kurta" value={f.productUrl} onChange={(e) => set({ productUrl: e.target.value.trim() })} /></Field>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Each creator makes</legend>
              <div className="grid max-w-md grid-cols-3 gap-3">{MAKE.map(([k, label]) => <div key={k}><label htmlFor={`m-${k}`} className="text-small text-body">{label}</label><Input id={`m-${k}`} type="number" inputMode="numeric" min={0} max={20} placeholder="0" value={make[k]} onChange={(e) => setMake({ ...make, [k]: e.target.value })} /></div>)}</div>
            </fieldset>
          </div>
        </Panel>
        <Panel title="Creator payment">
          <div className="space-y-5 px-5 pb-5">
            <Segmented label="How you pay" value={f.pay} onChange={(pay) => set({ pay })} options={[{ value: "paid", label: "Money" }, { value: "barter", label: "Free product" }, { value: "commission", label: "Share of sales" }]} />
            {f.pay === "paid" ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="min" label="Lowest price, in rupees" hint="Optional"><Input id="min" inputMode="numeric" autoComplete="off" maxLength={14} value={f.budgetMin} onChange={(e) => set({ budgetMin: e.target.value })} /></Field>
                <Field id="max" label="Highest price, in rupees" hint="For one creator, for everything above"><Input id="max" required inputMode="numeric" autoComplete="off" maxLength={14} value={f.budgetMax} onChange={(e) => set({ budgetMax: e.target.value })} /></Field>
              </div>
            ) : f.pay === "commission" ? (
              <>
                <Field id="share" label="Their share of each sale, in percent"><Input id="share" type="number" inputMode="numeric" required min={1} max={90} className="max-w-32" value={f.commission} onChange={(e) => set({ commission: e.target.value })} /></Field>
                <p className="text-body">Each creator gets their own version of your product link. You report the sales it brings, we work out their share, and you pay them directly.</p>
              </>
            ) : <p className="text-body">The creator keeps the product. Say in the brief what it is and what it&apos;s worth.</p>}
          </div>
        </Panel>
        <Panel title="Deadlines">
          <div className="grid gap-5 px-5 pb-5 sm:grid-cols-2">
            <Field id="by" label="Last day to apply"><Input id="by" type="date" required value={f.applyBy} onChange={(e) => set({ applyBy: e.target.value })} /></Field>
            <Field id="live" label="Post by, if it matters"><Input id="live" type="date" min={f.applyBy || undefined} value={f.goLive} onChange={(e) => set({ goLive: e.target.value })} /></Field>
          </div>
        </Panel>
        <details className="rounded-2xl border bg-card" open={!!c}>
          <summary className="focus-ring cursor-pointer rounded-2xl p-5 font-medium">
            Creator requirements
            <span className="mt-1 block text-small font-normal text-body">
              {[...f.categories, ...f.cities, ...f.languages, f.minFollowers && `From ${f.minFollowers} followers`, f.maxFollowers && `Up to ${f.maxFollowers} followers`].filter(Boolean).join(", ") || "Optional. All categories, cities, languages and audience sizes."}
            </span>
          </summary>
          <div className="space-y-5 px-5 pb-5">
            <Picks legend="Categories" hint="Pick none for any." options={categories} value={f.categories} onChange={(v) => set({ categories: v })} />
            <Picks legend="Cities" hint="Pick none for all of India." options={CITIES} value={f.cities} onChange={(v) => set({ cities: v })} />
            <Picks legend="Languages" hint="Pick none for any." options={LANGUAGES} value={f.languages} onChange={(v) => set({ languages: v })} />
            <div className="grid grid-cols-2 gap-5">
              <Field id="from" label="Followers from"><Input id="from" type="number" inputMode="numeric" min={0} placeholder="10000" value={f.minFollowers} onChange={(e) => set({ minFollowers: e.target.value })} /></Field>
              <Field id="to" label="Followers to"><Input id="to" type="number" inputMode="numeric" min={0} placeholder="200000" value={f.maxFollowers} onChange={(e) => set({ maxFollowers: e.target.value })} /></Field>
            </div>
          </div>
        </details>
        <Panel title="Visibility">
          <div className="space-y-3 px-5 pb-5">
            <Segmented label="Who sees it" value={f.status} onChange={(status) => set({ status })} options={[{ value: "open", label: "Creators who fit" }, { value: "private", label: "Invite only" }]} />
            <p className="text-small text-body">{f.status === "open" ? "They see your company name and this brief, and can apply with their price. You need at least 1 credit to post an open campaign. Posting doesn't use it." : "Nobody sees it until you send them an offer."}</p>
          </div>
        </Panel>
        <div className="flex gap-2"><Button type="submit" size="lg" loading={save.busy}>{c ? "Save" : "Post campaign"}</Button><Button asChild size="lg" variant="ghost"><Link href={back}>Cancel</Link></Button></div>
      </form>
    </div>
  );
}
