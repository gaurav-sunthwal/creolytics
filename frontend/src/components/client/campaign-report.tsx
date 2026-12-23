"use client";

import { useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Empty, Loaded, PageSkeleton, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { toCsv } from "@/lib/csv";
import { inr, num } from "@/lib/format";

type Sum = {
  spend: number; posts: number; views: number | null; engagement: number | null; engagementCounts: string[]; costPerEngagement: number | null;
  costPerView: number | null; costPer1000Views: number | null; orders: number; orderValue: number | null; costPerOrder: number | null; returnOnSpend: number | null;
};
type Row = Sum & {
  dealId: string | null; creator: { id: string; name: string; handle: string; followers: number }; status: string; fee: number; postsAgreed: number; postsDelivered: number;
  link: { code: string; destination: string } | null; clicks: number; visitors: number;
};
export type Report = { campaign: { id: string; title: string }; total: Sum & { clicks: number; visitors: number }; creators: Row[]; ordersByDay: [string, number][]; readAt: string };

const money = (n: number | null) => (n == null ? "—" : inr(n));
const count = (n: number | null) => (n == null ? "—" : num(n));

/** Totals and one row per creator. Shared links use the same view with editing turned off. */
export function ReportView({ r, onLink }: { r: Report; onLink?: (row: Row) => React.ReactNode }) {
  const t = r.total;
  const tiles: [string, string][] = [
    ["Spend", money(t.spend)], ["Views", count(t.views)], ["Cost per 1,000 views", money(t.costPer1000Views)],
    ["Engagement", count(t.engagement)], ["Cost per engagement", money(t.costPerEngagement)],
    ["Clicks", num(t.clicks)], ["Visitors", num(t.visitors)], ["Orders", num(t.orders)], ["Cost per order", money(t.costPerOrder)],
    ["Return on spend", t.returnOnSpend == null ? "—" : `${t.returnOnSpend}x`],
  ];
  const csv = () => toCsv([["Creator", "Status", "Fee", "Posts agreed", "Posts delivered", "Views", "Engagement", "Clicks", "Visitors", "Orders", "Order value"],
    ...r.creators.map((x) => [x.creator.name, x.status, String(x.fee), String(x.postsAgreed), String(x.postsDelivered), String(x.views ?? ""), String(x.engagement ?? ""), String(x.clicks), String(x.visitors), String(x.orders), String(x.orderValue ?? "")])]);
  return (
    <div className="space-y-5 px-5 pb-5">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map(([k, v]) => <div key={k} className="rounded-xl border p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-1 font-mono text-lg">{v}</dd></div>)}
      </dl>
      {t.engagementCounts.length > 0 && t.engagementCounts.length < 4 && <p className="text-small text-body">Engagement counts {t.engagementCounts.join(" and ")}; shares and saves aren&apos;t public for these posts.</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead><tr className="border-b text-left text-muted-foreground">{["Creator", "Delivered", "Views", "Engagement", "Cost / 1,000 views", "Clicks", "Orders", ""].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>
            {r.creators.map((x) => (
              <tr key={x.creator.id} className="border-b align-top">
                <td className="p-2"><span className="block font-medium">{x.creator.name}</span><span className="text-xs text-muted-foreground">{x.creator.handle} · {inr(x.fee)}</span></td>
                <td className="p-2 font-mono">{x.postsDelivered} of {x.postsAgreed}</td>
                <td className="p-2 font-mono">{count(x.views)}</td>
                <td className="p-2 font-mono">{count(x.engagement)}</td>
                <td className="p-2 font-mono">{money(x.costPer1000Views)}</td>
                <td className="p-2 font-mono">{x.clicks} <span className="text-xs text-muted-foreground">({x.visitors} people)</span></td>
                <td className="p-2 font-mono">{x.orders} <span className="text-xs text-muted-foreground">{money(x.orderValue)}</span></td>
                <td className="p-2">{onLink?.(x)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Views are each post&apos;s latest public count. Clicks leave out bots. Read {new Date(r.readAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.</span>
        <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(csv()).catch(() => undefined)}>Copy as CSV</Button>
      </div>
    </div>
  );
}

/** A campaign's results, with tracked links, reported orders and a read-only share link. */
export function CampaignReport({ campaignId }: { campaignId: string }) {
  const query = useQuery({ queryKey: ["campaign-report", campaignId], queryFn: () => api<Report>(`/campaigns/${campaignId}/report`) });
  const [shared, setShared] = useState<string | null>(null);
  const share = useAction(() => api<{ token: string; expiresAt: string }>(`/campaigns/${campaignId}/report/share`, { method: "POST", json: { days: 14 } }), (r) => {
    setShared(`${location.origin}/share/report#${r.token}`);
    return "Read-only link made. It works for 14 days.";
  });
  return (
    <Panel title="Results" actions={<Button size="sm" variant="outline" loading={share.busy} onClick={() => share.run([])}>Share read-only</Button>}>
      {shared && <p className="mx-5 mb-3 rounded-lg bg-subtle p-3 text-small [overflow-wrap:anywhere]">{shared}</p>}
      <Loaded query={query}>
        {(r) => r.creators.length ? <>
          <ReportView r={r} onLink={(row) => <LinkCell campaignId={campaignId} row={row} />} />
          <OrderForm campaignId={campaignId} rows={r.creators} />
        </> : <Empty title="No results yet">Results start once a creator agrees. Add a tracked link for each creator to count clicks and orders.</Empty>}
      </Loaded>
    </Panel>
  );
}

function LinkCell({ campaignId, row }: { campaignId: string; row: Row }) {
  const [editing, setEditing] = useState(false);
  const [dest, setDest] = useState(row.link?.destination ?? "");
  const [made, setMade] = useState<string | null>(null);
  const save = useAction((destination: string) => api<{ url: string }>(`/campaigns/${campaignId}/links`, { method: "POST", json: { dealId: row.dealId, destination } }), (r) => {
    setMade(r.url); setEditing(false);
    return "Tracked link saved";
  });
  if (!editing) return <div className="space-y-1">{(made || row.link) && <p className="font-mono text-xs [overflow-wrap:anywhere]">{made ?? `…/r/${row.link!.code}`}</p>}<Button size="sm" variant="outline" onClick={() => setEditing(true)}>{row.link ? "Change link" : "Tracked link"}</Button></div>;
  return (
    <form className="flex min-w-56 gap-1" onSubmit={(e) => { e.preventDefault(); save.run([dest]); }}>
      <Input aria-label="Where the link goes" placeholder="https://yourshop.in/product" value={dest} onChange={(e) => setDest(e.target.value)} className="h-9 text-sm" />
      <Button size="sm" type="submit" loading={save.busy}>Save</Button>
    </form>
  );
}

function OrderForm({ campaignId, rows }: { campaignId: string; rows: Row[] }) {
  const linked = rows.filter((r) => r.link);
  const [f, setF] = useState({ code: "", orderRef: "", value: "", when: new Date().toISOString().slice(0, 10), returned: false });
  const add = useAction(() => api<void>(`/campaigns/${campaignId}/orders`, { method: "POST", json: { code: f.code || linked[0]?.link?.code, orderRef: f.orderRef, value: Number(f.value), occurredAt: new Date(f.when).toISOString(), returned: f.returned } }), () => {
    setF({ ...f, orderRef: "", value: "" });
    return "Order added";
  });
  if (!linked.length) return null;
  return (
    <form className="mx-5 mb-5 grid gap-2 rounded-xl border p-4 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); add.run([]); }}>
      <p className="text-sm font-medium sm:col-span-5">Add an order that came through a link</p>
      <select aria-label="Creator" className="focus-ring h-10 rounded-lg border bg-card px-2 text-sm" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })}>
        {linked.map((r) => <option key={r.link!.code} value={r.link!.code}>{r.creator.name}</option>)}
      </select>
      <Input aria-label="Order number" placeholder="Order number" required value={f.orderRef} onChange={(e) => setF({ ...f, orderRef: e.target.value })} />
      <Input aria-label="Order value in rupees" placeholder="Value (₹)" type="number" min={0} required value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
      <Input aria-label="Order date" type="date" required value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} />
      <Button type="submit" loading={add.busy}>Add</Button>
      <label className="flex items-center gap-2 text-small sm:col-span-5"><input type="checkbox" checked={f.returned} onChange={(e) => setF({ ...f, returned: e.target.checked })} className="accent-primary" /> Returned (counts against the totals)</label>
    </form>
  );
}

const onHash = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };

/** The read-only report a brand shared. The token is after the #, so it never reaches a server log. */
export function SharedReport() {
  const token = useSyncExternalStore(onHash, () => location.hash.slice(1), () => null);
  const q = useQuery({ queryKey: ["shared-report", token], queryFn: () => api<Report>(`/shared/reports/${encodeURIComponent(token!)}`), enabled: !!token, retry: false });
  if (token === "" || q.error) return <Empty title="This report link didn't open">{q.error?.message ?? "The link is missing its key."}</Empty>;
  if (!q.data) return <PageSkeleton />;
  return <div className="rounded-2xl border bg-card pt-5"><h1 className="px-5 pb-4 text-xl font-semibold">{q.data.campaign.title}</h1><ReportView r={q.data} /></div>;
}
