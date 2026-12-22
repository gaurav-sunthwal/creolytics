"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { BrandView } from "@/components/preview";
import { Button } from "@/components/ui/button";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type Field = { key: string; label: string; kind: string; choices?: string[]; required: boolean };
type Group = { key: string; title: string; tab: string; note: string; limit: number; fields: Field[] };
type Row = Record<string, string | number>;
type Kit = { values: Record<string, Row[]>; version: number; published: boolean; updated: string | null };
type Data = Kit & { groups: Group[]; live: boolean; name: string };
const path = "/creator/media-kit";
const numeric = (f: Field) => ["money", "number", "percent"].includes(f.kind);

/** Their kit as brands see it, collected from the platforms. Extras only they know are added behind a button. */
export function MediaKit() {
  const [editing, edit] = useState(false);
  const query = useQuery({ queryKey: [path], queryFn: () => api<Data>(path), enabled: editing });
  if (editing) return <Loaded query={query}>{data => <Editor data={data} done={() => edit(false)} />}</Loaded>;
  return <>
    <PageHeader title="Media kit" actions={<Button variant="outline" onClick={() => edit(true)}><Plus /> Add extras</Button>}>
      Preview your connected channels and available analytics together. Contact details stay hidden in this preview.
    </PageHeader>
    <BrandView className="h-[calc(100dvh-13rem)] min-h-[36rem]" />
  </>;
}

function Control({ field: f, value, change }: { field: Field; value: string; change: (s: string) => void }) {
  const props = { value, className: "focus-ring mt-1.5 block min-h-11 w-full min-w-0 rounded-[10px] border border-border-strong bg-card px-3 py-2 text-[15px] font-normal text-foreground",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => change(e.target.value) };
  return (
    <label className={cn("block min-w-0 text-sm font-medium text-body", ["long", "url"].includes(f.kind) && "@lg:col-span-2")}>
      {f.label}{f.kind === "percent" ? " (%)" : f.kind === "money" ? " (₹)" : ""}{f.required && " *"}
      {f.choices ? <select {...props}><option value="">Choose</option>{f.choices.map(x => <option key={x}>{x}</option>)}</select>
        : f.kind === "long" ? <textarea {...props} maxLength={600} rows={3} />
        : <input {...props} type={numeric(f) ? "number" : f.kind} maxLength={f.kind === "url" ? 600 : 180}
            placeholder={f.kind === "url" ? "https://" : undefined} min={f.kind === "money" ? 1 : 0}
            max={f.kind === "percent" ? 100 : undefined} step={f.kind === "percent" ? "any" : undefined} />}
    </label>
  );
}

function Editor({ data, done }: { data: Data; done: () => void }) {
  const cache = useQueryClient();
  const [saved, setSaved] = useState<Kit>(data);
  const [values, setValues] = useState(data.values);
  const [reviewing, review] = useState(false);
  const [manual, setManual] = useState(false);
  const visible = data.groups.filter(g => manual || !["Audience", "Performance"].includes(g.tab) || values[g.key]?.length);
  const [tab, setTab] = useState("Overview");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const tabs = [...new Set(visible.map(g => g.tab))];
  const dirty = values !== saved.values;
  const count = (t: string) => data.groups.filter(g => g.tab === t && values[g.key]?.some(row => Object.keys(row).length)).length;
  const filled = tabs.filter(t => count(t)).length;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(g: Group, rows: Row[]) {
    setValues({ ...values, [g.key]: rows });
    setError("");
  }

  async function save(published: boolean) {
    const clean: Kit["values"] = {};
    for (const g of data.groups) {
      const rows = (values[g.key] ?? []).filter(row => Object.keys(row).length);
      if (!rows.length) continue;
      clean[g.key] = rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) =>
        [key, numeric(g.fields.find(f => f.key === key)!) ? Number(value) : value])));
    }
    if (saved.published && !published && !window.confirm("Hide this kit from brands and keep the current version private?")) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<Kit>(path, { method: "PUT", json: { version: saved.version, values: clean, published } });
      setSaved(next);
      setValues(next.values);
      cache.setQueryData([path], { ...data, ...next });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not save your changes. Try again.";
      const group = data.groups.find(g => message.startsWith(g.title));
      if (group) { review(false); setTab(group.tab); }
      setError(message);
    } finally { setBusy(false); }
  }

  return <>
    <PageHeader title="Add extras" actions={<Button variant="outline" onClick={() => (!dirty || window.confirm("Leave without saving your changes?")) && done()}><ArrowLeft /> Back to my kit</Button>}>
      Connected channels fill in available stats automatically. Add your past campaigns, packages, availability or terms. Every section is optional.
    </PageHeader>
    <div className="@container">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-deep p-5 text-white sm:p-6">
        <div className="min-w-0">
          <h2 className="display break-words text-2xl">{data.name}</h2>
          <p className="mt-1 max-w-prose text-sm text-white/85">{saved.published && data.live ? "Visible to brands that unlocked your profile." : "Private. Only you can see these details."} Published entries are labelled as supplied by you.</p>
        </div>
        <div className="min-w-40 text-sm">
          {filled} of {tabs.length} sections started
          <div className="mt-2 flex gap-1">{tabs.map(t => <span key={t} className={cn("h-1.5 flex-1 rounded-full", count(t) ? "bg-secondary" : "bg-white/25")} />)}</div>
        </div>
      </div>
      {!reviewing && <label className="mb-5 flex items-start gap-2 text-small text-body">
        <input className="mt-0.5 size-4 accent-primary" type="checkbox" checked={manual} onChange={e => { setManual(e.target.checked); if (!e.target.checked) setTab("Overview"); }} />
        Add a separate audience or performance report for information the platforms did not supply
      </label>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-xl">{reviewing ? "Details for brands" : "Edit your kit"}</h2>
        <Button variant="outline" disabled={!filled && !reviewing} onClick={() => review(!reviewing)}>
          {reviewing ? "Back to editing" : "Review before sharing"}
        </Button>
      </div>
      {reviewing ? <div className="space-y-5">
        <p className="text-sm text-body">Review everything you entered, including unsaved edits. Your profile, base rates and platform report are managed separately.</p>
        {data.groups.filter(g => values[g.key]?.some(r => Object.keys(r).length)).map(g =>
          <Panel key={g.key} title={g.title} actions={<Button variant="outline" onClick={() => { review(false); setTab(g.tab); }}>Edit {g.title.toLowerCase()}</Button>}>
            <div className="divide-y">{values[g.key].filter(row => Object.keys(row).length).map((row, i) =>
              <dl key={i} className="grid gap-4 px-5 py-5 @lg:grid-cols-2 @3xl:grid-cols-3">
                {g.fields.filter(f => row[f.key] != null).map(f => <div key={f.key}>
                  <dt className="text-sm text-body">{f.label}</dt>
                  <dd className="mt-1 whitespace-pre-line [overflow-wrap:anywhere]">{f.kind === "money" ? "₹" : ""}{row[f.key]}{f.kind === "percent" ? "%" : ""}</dd>
                </div>)}
              </dl>)}</div>
          </Panel>)}
      </div> : <div className="grid items-start gap-5 @4xl:grid-cols-[184px_1fr]">
        <nav aria-label="Edit sections" className="flex flex-wrap gap-1 @4xl:sticky @4xl:top-24 @4xl:flex-col">
          {tabs.map(t => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}
            className={cn("focus-ring flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium hover:bg-muted", t === tab && "bg-secondary text-primary")}>
            {t}{count(t) > 0 && <Check aria-label="Started" size={15} />}
          </button>)}
        </nav>
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <legend className="mb-2 text-sm text-body">Fields marked * are required to publish an entry. Empty sections stay hidden.</legend>
          {visible.filter(g => g.tab === tab).map(g => {
            const rows = values[g.key]?.length ? values[g.key] : [{}];
            return <Panel key={g.key} title={g.title} note={g.note}>
              <div className="@container divide-y">
                {rows.map((row, index) => {
                  const fields = <div className="grid min-w-0 gap-4 px-5 pb-6 @lg:grid-cols-2">
                    {g.fields.map(f => <Control key={f.key} field={f} value={String(row[f.key] ?? "")} change={value => {
                      const next = { ...row, [f.key]: value };
                      if (!value.trim()) delete next[f.key];
                      update(g, rows.map((r, i) => i === index ? next : r));
                    }} />)}
                    {g.limit > 1 && (rows.length > 1 || Object.keys(row).length > 0) &&
                      <Button className="justify-self-start text-destructive" variant="ghost" onClick={() => {
                        if (Object.keys(row).length && !window.confirm("Remove this entry? Save to apply the change.")) return;
                        update(g, rows.filter((_, i) => i !== index));
                      }}><Trash2 />Remove entry</Button>}
                  </div>;
                  if (g.limit === 1) return <div key={index}>{fields}</div>;
                  return <details key={index} open={index === rows.length - 1}>
                    <summary className="focus-ring cursor-pointer break-words px-5 py-4 text-sm font-medium text-primary hover:bg-subtle">
                      {index + 1}. {[row.title || row.brand || row.name || row.platform || "New entry", row.format || row.dimension || row.population, row.until || row.date].filter(Boolean).join(", ")}
                    </summary>
                    {fields}
                  </details>;
                })}
                {rows.length < g.limit && <div className="p-4"><Button variant="outline" onClick={() => update(g, [...rows, {}])}><Plus />Add entry</Button></div>}
              </div>
            </Panel>;
          })}
        </fieldset>
      </div>}
      <div className="sticky bottom-0 z-10 mt-5 flex flex-wrap items-center justify-between gap-3 border-t bg-card py-3">
        {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
        <p role="status" className="text-sm text-body">{busy ? "Saving…" : dirty ? "Unsaved changes" : saved.updated ? `Saved ${new Date(saved.updated).toLocaleString("en-IN")}` : "All sections are optional"}
          {!data.live && " • Make your profile live before publishing."}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy || (!dirty && !saved.published)} onClick={() => save(false)}><EyeOff />{saved.published ? "Make private" : "Save draft"}</Button>
          <Button disabled={busy || !data.live || !filled || (!dirty && saved.published)} onClick={() => save(true)}><Eye />{saved.published ? "Update kit" : "Publish kit"}</Button>
        </div>
      </div>
    </div>
  </>;
}
