"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Note } from "@/components/client/creator-notes";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { inr, num } from "@/lib/format";
import { noFilters, parseQuery } from "@/lib/search";

type Tab = "reports" | "scout" | "trends" | "notes";

/** Everything that looks across campaigns and creators: combined results, AI scout, trends and the team's notes. */
export function Insights() {
  const [tab, setTab] = useState<Tab>("reports");
  return (
    <>
      <PageHeader title="Reports and trends">All your campaigns together, a scout for a brief, what other brands run, and your team&apos;s notes on creators.</PageHeader>
      <Segmented label="Section" value={tab} onChange={setTab} className="mb-5"
        options={[{ value: "reports", label: "Combined results" }, { value: "scout", label: "AI scout" }, { value: "trends", label: "Trends" }, { value: "notes", label: "Notes" }]} />
      {tab === "reports" && <Combined />}
      {tab === "scout" && <Scout />}
      {tab === "trends" && <Trends />}
      {tab === "notes" && <Notes />}
    </>
  );
}

type Group = { key: string; creators: number; campaigns: number; spend: number; views: number; clicks: number; orders: number; costPer1000Views: number | null; costPerOrder: number | null };

function Combined() {
  const [by, setBy] = useState<"month" | "category" | "size" | "campaign">("month");
  const q = useQuery({ queryKey: ["combined", by], queryFn: () => api<{ groups: Group[]; uniqueCreators: number; campaigns: number }>("/reports/combined", { query: { by } }) });
  return (
    <Panel title="Combined results" actions={<Segmented label="Group by" value={by} onChange={setBy} options={[{ value: "month", label: "Month" }, { value: "category", label: "Category" }, { value: "size", label: "Size" }, { value: "campaign", label: "Campaign" }]} />}>
      <Loaded query={q}>
        {(r) => !r.groups.length ? <Empty title="No results yet">Results show once a creator agrees in one of your campaigns.</Empty> : (
          <div className="overflow-x-auto px-5 pb-5">
            <p className="mb-3 text-small text-body">{r.uniqueCreators} creators across {r.campaigns} campaigns. A creator in two campaigns counts once in each group.</p>
            <table className="w-full min-w-[40rem] text-sm">
              <thead><tr className="border-b text-left text-muted-foreground">{["", "Creators", "Campaigns", "Spend", "Views", "Cost / 1,000 views", "Clicks", "Orders", "Cost per order"].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>{r.groups.map((g) => <tr key={g.key} className="border-b font-mono"><td className="p-2 font-sans font-medium capitalize">{g.key}</td><td className="p-2">{g.creators}</td><td className="p-2">{g.campaigns}</td><td className="p-2">{inr(g.spend)}</td><td className="p-2">{num(g.views)}</td>
                <td className="p-2">{g.costPer1000Views == null ? "—" : inr(g.costPer1000Views)}</td><td className="p-2">{g.clicks}</td><td className="p-2">{g.orders}</td><td className="p-2">{g.costPerOrder == null ? "—" : inr(g.costPerOrder)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Loaded>
    </Panel>
  );
}

type ScoutItem = { creator: { id: string; name: string; handle: string; category: string; city: string; followers: number; qualityScore: number | null }; reason: string | null };

function Scout() {
  const [brief, setBrief] = useState("");
  const run = useMutation({ mutationFn: () => api<{ rankedBy: "ai" | "score"; items: ScoutItem[] }>("/scout", { method: "POST", json: { brief, filters: { ...noFilters, ...parseQuery(brief) } } }) });
  return (
    <Panel title="AI scout" note="Our database picks the creators that match; the AI only puts them in order for your brief">
      <form className="space-y-3 px-5 pb-5" onSubmit={(e) => { e.preventDefault(); run.mutate(); }}>
        <Textarea rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Hindi food creators in Pune under 1 lakh followers for a new snack" />
        <Button type="submit" disabled={brief.trim().length < 10} loading={run.isPending}>Find creators</Button>
        {run.error && <p role="alert" className="text-small text-destructive">{run.error.message}</p>}
        {run.data && (run.data.items.length ? <>
          <p className="text-small text-body">{run.data.rankedBy === "ai" ? "Put in order by AI for your brief." : "AI isn't available, so these are in score order."}</p>
          <ol className="divide-y rounded-xl border">{run.data.items.map(({ creator: c, reason }, i) => (
            <li key={c.id} className="flex gap-3 p-3"><span className="font-mono text-muted-foreground">{i + 1}</span><div className="min-w-0">
              <Link href={`/app/creator/${c.id}`} className="font-medium hover:underline">{c.name}</Link> <span className="text-xs text-muted-foreground">{c.handle} · {c.category} · {c.city} · {num(c.followers)}</span>
              {reason && <p className="text-sm text-body">{reason}</p>}
            </div></li>
          ))}</ol>
        </> : <Empty title="Nobody matched">Try fewer words about place, size or language.</Empty>)}
      </form>
    </Panel>
  );
}

type Idea = { brand: string; hashtag: string; creators: number; posts: number; from: string; to: string; examples: string[] };
type Share = { brands: { brand: string; creators: number; posts: number; paidPosts: number; share: number }[]; sharedCreators: number; creatorsRead: number; days: number };

function Trends() {
  const cov = useQuery({ queryKey: ["coverage"], queryFn: () => api<{ minimum: number; categories: { category: string; creators: number; ready: boolean }[] }>("/trends/coverage") });
  const [cat, setCat] = useState("");
  const ideas = useQuery({ queryKey: ["ideas", cat], queryFn: () => api<{ ideas: Idea[] }>("/trends/ideas", { query: { category: cat } }), enabled: !!cat });
  const [brands, setBrands] = useState("");
  const share = useMutation({ mutationFn: () => api<Share>("/trends/competitors", { query: { brands } }) });
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Panel title="Campaign ideas" note="One brand and hashtag used by 5 or more creators within 45 days">
        <Loaded query={cov}>
          {(c) => (
            <div className="space-y-3 px-5 pb-5">
              <p className="text-small text-body">A category opens at {c.minimum} creators, so a handful of accounts can&apos;t pass for a trend.</p>
              <ul className="flex flex-wrap gap-2">{c.categories.map((x) => (
                <li key={x.category}><Button size="sm" variant={cat === x.category ? "default" : "outline"} disabled={!x.ready} onClick={() => setCat(x.category)}>{x.category} · {x.creators}</Button></li>
              ))}</ul>
              {cat && <Loaded query={ideas}>{(r) => r.ideas.length ? <ul className="divide-y rounded-xl border">{r.ideas.map((x) => (
                <li key={x.brand + x.hashtag} className="p-3 text-sm"><strong>{x.brand}</strong> {x.hashtag} · {x.creators} creators, {x.posts} posts, {x.from} to {x.to}
                  <span className="ml-1">{x.examples.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="ml-1 text-xs text-primary underline">post {i + 1}</a>)}</span></li>
              ))}</ul> : <p className="text-small text-body">No shared campaigns found in recent posts.</p>}</Loaded>}
            </div>
          )}
        </Loaded>
      </Panel>
      <Panel title="Competitors" note="Up to 5 brand handles, over the last 90 days">
        <form className="space-y-3 px-5 pb-5" onSubmit={(e) => { e.preventDefault(); share.mutate(); }}>
          <div className="flex gap-2"><Input value={brands} onChange={(e) => setBrands(e.target.value)} placeholder="@brandone, @brandtwo" /><Button type="submit" loading={share.isPending} disabled={!brands.trim()}>Compare</Button></div>
          {share.error && <p role="alert" className="text-small text-destructive">{share.error.message}</p>}
          {share.data && <>
            <table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground">{["Brand", "Creators", "Posts", "Paid", "Share of posts"].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>{share.data.brands.map((b) => <tr key={b.brand} className="border-b font-mono"><td className="p-2 font-sans">{b.brand}</td><td className="p-2">{b.creators}</td><td className="p-2">{b.posts}</td><td className="p-2">{b.paidPosts}</td><td className="p-2">{b.share}%</td></tr>)}</tbody></table>
            <p className="text-xs text-muted-foreground">{share.data.sharedCreators} creators posted for more than one of these. From the recent posts of {num(share.data.creatorsRead)} creators we list, not all of Instagram or YouTube.</p>
          </>}
        </form>
      </Panel>
    </div>
  );
}

type NoteRow = Note & { creator: { id: string; name: string; handle: string; category: string; followers: number } };

function Notes() {
  const [tag, setTag] = useState("");
  const q = useQuery({ queryKey: ["notes", "all", tag], queryFn: () => api<NoteRow[]>("/notes", { query: { tag } }) });
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<{ saved: number; errors: { line: number; reason: string }[] } | null>(null);
  const load = useAction(() => api<{ saved: number; errors: { line: number; reason: string }[] }>("/notes/import", { method: "POST", json: { csv } }), (r) => { setResult(r); return `${r.saved} saved`; });
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_380px]">
      <Panel title="Notes on creators" actions={<Input className="w-40" placeholder="Filter by tag" value={tag} onChange={(e) => setTag(e.target.value)} />}>
        <Loaded query={q}>{(rows) => rows.length ? (
          <ul className="divide-y px-5 pb-5">{rows.map((n) => (
            <li key={n.creator.id} className="py-3 text-sm"><Link href={`/app/creator/${n.creator.id}`} className="font-medium hover:underline">{n.creator.name}</Link> <span className="text-xs text-muted-foreground">{n.creator.handle} · {n.creator.category}</span>
              <p className="text-body">{[n.rating && `${n.rating}/5`, n.owner && `Looked after by ${n.owner}`, n.tags.join(", ")].filter(Boolean).join(" · ")}</p>
              {n.note && <p className="mt-1 whitespace-pre-line">{n.note}</p>}</li>
          ))}</ul>
        ) : <Empty title="No notes yet">Add notes from a creator&apos;s page, or import a CSV.</Empty>}</Loaded>
      </Panel>
      <Panel title="Import from CSV">
        <form className="space-y-3 px-5 pb-5" onSubmit={(e) => { e.preventDefault(); load.run([]); }}>
          <p className="text-small text-body">Columns: handle, and any of tags (separate with ;), owner, rating (1 to 5), note. Other columns become your own fields.</p>
          <input type="file" accept=".csv,text/csv" aria-label="CSV file" className="text-sm" onChange={(e) => e.target.files?.[0]?.text().then(setCsv)} />
          <Textarea rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"handle,tags,rating,note\n@creator,diwali;food,4,Fast replies"} />
          <Button type="submit" disabled={!csv.trim()} loading={load.busy}>Import</Button>
          {result && result.errors.length > 0 && <div role="alert" className="rounded-lg bg-subtle p-3 text-small"><p className="font-medium">{result.errors.length} lines need fixing</p>
            <ul className="mt-1 space-y-0.5">{result.errors.map((e) => <li key={e.line}>Line {e.line}: {e.reason}</li>)}</ul></div>}
        </form>
      </Panel>
    </div>
  );
}
