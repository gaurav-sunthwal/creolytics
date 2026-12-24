"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Switch } from "@/components/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { roles } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { adminService } from "@/lib/services/admin";
import type { Role, Settings } from "@/types";
import type { CollectionSettings } from "@/types/portal";

const ROLES = Object.keys(roles) as Role[];
/** Checked by the app today. The rest are shown for reference until the backend enforces them. */
const EDITABLE: [string, Role][] = [["Unlock creators", "client"], ["Export the audit log", "admin"]];

export function AdminSettings() {
  const query = useQuery({ queryKey: ["settings"], queryFn: adminService.settings });
  return (
    <>
      <PageHeader title="Settings">Plans, limits and what each role can do.</PageHeader>
      <Loaded query={query}>{(s) => <SettingsForm key={JSON.stringify(s)} saved={s} />}</Loaded>
    </>
  );
}

const PLATFORMS = [["instagram", "Instagram"], ["youtube", "YouTube"]] as const;
const whole = (n: number, min: number) => Number.isInteger(n) && n >= min;

function SettingsForm({ saved }: { saved: Settings & Partial<CollectionSettings> }) {
  const [s, setS] = useState(saved);
  const save = useAction((v: Settings & Partial<CollectionSettings>) => adminService.updateSettings(v), () => ({ title: "Settings saved", description: "Prices update on the public site in this browser." }));
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const badPlans = s.plans.some((p) => !Number.isInteger(p.credits) || p.credits < 1 || [p.price, p.yearly].some((n) => n != null && !(n >= 0)));
  const badLimits = [s.flagPerHour, s.blockPerHour, s.reverifyDays].some((n) => !whole(n, 1)) || s.blockPerHour < s.flagPerHour;
  const c = hasCollection(s) ? s : undefined;
  const badCollection = !!c && (!c.categories.length || c.categories.some((x) => x.length > 40) || !whole(c.maxIdleDays, 0) || !whole(c.linksPerDay, 1)
    || [c.defaultQuota, ...Object.values(c.minFollowers), ...Object.values(c.quotas).flatMap((q) => Object.values(q))].some((n) => !whole(n, 0)) || Object.values(c.llm).some((n) => !(n >= 0)) || !!c.templates?.some((t) => !t.title.trim() || !t.body.trim()));
  const plan = (i: number, patch: Partial<Settings["plans"][number]>) => setS({ ...s, plans: s.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const limit = (key: "flagPerHour" | "blockPerHour" | "reverifyDays", label: string, hint: string) => (
    <Field id={key} label={label} hint={hint}><Input id={key} type="number" min={1} value={Number.isNaN(s[key]) ? "" : s[key]} onChange={(e) => setS({ ...s, [key]: e.target.valueAsNumber })} /></Field>
  );
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!badPlans && !badLimits && !badCollection) save.run([s]); }}>
      <Panel title="Plans and credit prices" note="Leave a price empty to show “Price on request”.">
        <div className="grid gap-4 p-5 pt-1 sm:grid-cols-2 xl:grid-cols-4">
          {s.plans.map((p, i) => (
            <fieldset key={p.name} className="space-y-4 rounded-lg border p-4 [&>legend+*]:clear-both">
              <legend className="float-left mb-4 w-full font-medium">{p.name}</legend>
              <Field id={`price-${p.name}`} label="Price a month (₹)"><Input id={`price-${p.name}`} type="number" min={0} placeholder="Not set" value={p.price ?? ""} onChange={(e) => plan(i, { price: e.target.value === "" ? null : e.target.valueAsNumber })} /></Field>
              <Field id={`yearly-${p.name}`} label="Price a year (₹)"><Input id={`yearly-${p.name}`} type="number" min={0} placeholder="Not set" value={p.yearly ?? ""} onChange={(e) => plan(i, { yearly: e.target.value === "" ? null : e.target.valueAsNumber })} /></Field>
              <Field id={`credits-${p.name}`} label="Credits a month"><Input id={`credits-${p.name}`} type="number" min={1} value={Number.isNaN(p.credits) ? "" : p.credits} onChange={(e) => plan(i, { credits: e.target.valueAsNumber })} /></Field>
            </fieldset>
          ))}
        </div>
        {badPlans && <p role="alert" className="px-5 pb-5 text-small text-destructive">Prices can&apos;t be below 0, and credits must be whole numbers above 0.</p>}
      </Panel>
      <Panel title="Rate limits">
        <div className="grid gap-5 p-5 pt-1 md:grid-cols-3">
          {limit("flagPerHour", "Flag after", "Unlocks in 1 hour that mark a client for review")}
          {limit("blockPerHour", "Block after", "Unlocks in 1 hour before more are refused")}
          {limit("reverifyDays", "Re-verify after", "Days since the last check")}
        </div>
        {badLimits && <p role="alert" className="px-5 pb-5 text-small text-destructive">Use whole numbers above 0, and keep the block limit at or above the flag limit.</p>}
      </Panel>
      {c && <CollectionPanels c={c} set={(patch) => setS({ ...s, ...patch })} bad={badCollection} />}
      {c && <Outreach c={c} set={(patch) => setS({ ...s, ...patch })} />}
      <Panel title="Roles" note="Greyed switches are fixed. The server will enforce them.">
        <div className="border-t">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Permission</TableHead>{ROLES.map((r) => <TableHead key={r} className="text-center">{roles[r].title}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {Object.entries(s.permissions).map(([name, allowed]) => (
                <TableRow key={name}>
                  <TableCell className="font-medium">{name}</TableCell>
                  {ROLES.map((r) => <TableCell key={r} className="text-center"><Switch label={`${name}, ${roles[r].title}`} checked={allowed[r]} disabled={!EDITABLE.some(([n, role]) => n === name && role === r)} onChange={(on) => setS({ ...s, permissions: { ...s.permissions, [name]: { ...allowed, [r]: on } } })} /></TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Panel>
      <div className="sticky bottom-4 flex items-center justify-end gap-2 rounded-2xl border bg-card p-3 shadow-float">
        <p className="mr-auto pl-2 text-small text-muted-foreground">{dirty ? "You have unsaved changes." : "Everything is saved."}</p>
        <Button type="button" variant="ghost" disabled={!dirty} onClick={() => setS(saved)}>Undo</Button>
        <Button type="submit" disabled={!dirty || badPlans || badLimits || badCollection} loading={save.busy}>Save settings</Button>
      </div>
    </form>
  );
}

const hasCollection = (s: Settings & Partial<CollectionSettings>): s is Settings & CollectionSettings => !!s.categories;

const toList = (text: string) => [...new Set(text.split("\n").map((x) => x.trim()).filter(Boolean))];

function CollectionPanels({ c, set, bad }: { c: CollectionSettings; set: (patch: Partial<CollectionSettings>) => void; bad: boolean }) {
  // Keeps the text as typed, so a new empty line stays. Undo changes the list underneath, and then the list wins.
  const [typed, setTyped] = useState("");
  const names = toList(typed).join() === c.categories.join() ? typed : c.categories.join("\n");
  const number = (id: string, label: string, value: number, onChange: (n: number) => void, hint?: string) => (
    <Field id={id} label={label} hint={hint}><Input id={id} type="number" min={0} step="any" value={Number.isNaN(value) ? "" : value} onChange={(e) => onChange(e.target.valueAsNumber)} /></Field>
  );
  const setQuota = (platform: string, category: string, text: string) => {
    const { [category]: _old, ...rest } = c.quotas[platform] ?? {};
    set({ quotas: { ...c.quotas, [platform]: text === "" ? rest : { ...rest, [category]: Number(text) } } });
  };
  return (
    <>
      <Panel title="Adding creators" note="Checked for every link an analyst submits.">
        <div className="grid gap-5 p-5 pt-1 md:grid-cols-3">
          {PLATFORMS.map(([id, label]) => <div key={id}>{number(`min-${id}`, `Minimum on ${label}`, c.minFollowers[id], (n) => set({ minFollowers: { ...c.minFollowers, [id]: n } }), id === "youtube" ? "Subscribers" : "Followers")}</div>)}
          {number("maxIdleDays", "Must have posted within (0 = off)", c.maxIdleDays, (maxIdleDays) => set({ maxIdleDays }), "Days")}
          {number("linksPerDay", "Links per analyst a day", c.linksPerDay, (linksPerDay) => set({ linksPerDay }), "Duplicates and refused links count too")}
        </div>
        <div className="flex items-center justify-between gap-4 border-t px-5 py-4">
          <p><span className="font-medium">Engagement rate for YouTube</span><span className="block text-small text-muted-foreground">Turn this on only once YouTube has approved it. Their rules don&apos;t allow calculated numbers without approval.</span></p>
          <Switch label="Engagement rate for YouTube" checked={c.youtubeEngagement} onChange={(youtubeEngagement) => set({ youtubeEngagement })} />
        </div>
      </Panel>
      <Panel title="AI budget" note="At the limit, the AI stops and new creators wait for you to pick a category.">
        <div className="grid gap-5 p-5 pt-1 md:grid-cols-3">
          {number("cap", "Limit a month (₹)", c.llm.monthlyCapInr, (n) => set({ llm: { ...c.llm, monthlyCapInr: n } }))}
          {number("llm-in", "Price per million input tokens (₹)", c.llm.inputInrPerMillion, (n) => set({ llm: { ...c.llm, inputInrPerMillion: n } }), "Our estimate. Check Google's price list.")}
          {number("llm-out", "Price per million output tokens (₹)", c.llm.outputInrPerMillion, (n) => set({ llm: { ...c.llm, outputInrPerMillion: n } }), "Our estimate. Check Google's price list.")}
        </div>
      </Panel>
      <Panel title="Categories and limits" note="How many creators we want in each. An empty box uses the standard limit.">
        <div className="grid items-start gap-5 p-5 pt-1 lg:grid-cols-[280px_1fr]">
          <div className="space-y-5">
            {number("defaultQuota", "Standard limit", c.defaultQuota, (defaultQuota) => set({ defaultQuota }), "Creators per category, on each platform")}
            <Field id="categories" label="Category list" hint="One per line. Creators already in a removed category keep it.">
              <Textarea id="categories" rows={14} value={names} onChange={(e) => { setTyped(e.target.value); set({ categories: toList(e.target.value) }); }} />
            </Field>
          </div>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Category</TableHead>{PLATFORMS.map(([id, label]) => <TableHead key={id}>{label}</TableHead>)}</TableRow></TableHeader>
              <TableBody>
                {c.categories.map((name) => (
                  <TableRow key={name}>
                    <TableCell className="font-medium">{name}</TableCell>
                    {PLATFORMS.map(([id, label]) => <TableCell key={id}><Input aria-label={`${name} limit on ${label}`} type="number" min={0} placeholder={String(c.defaultQuota)} value={c.quotas[id]?.[name] ?? ""} onChange={(e) => setQuota(id, name, e.target.value)} className="h-9 w-24 md:text-sm" /></TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
        {bad && <p role="alert" className="px-5 pb-5 text-small text-destructive">Use whole numbers, keep at least one category, and keep category names under 40 characters.</p>}
      </Panel>
    </>
  );
}

type Template = NonNullable<CollectionSettings["templates"]>[number];

function Outreach({ c, set }: { c: CollectionSettings; set: (patch: Partial<CollectionSettings>) => void }) {
  const templates = c.templates ?? [];
  const change = (i: number, patch: Partial<Template>) => set({ templates: templates.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  return (
    <>
      <Panel title="Outreach templates" note="Analysts can read and copy these, not change them.">
        <div className="space-y-4 p-5 pt-1">
          {templates.map((t, i) => (
            <div key={i} className="grid gap-3 rounded-lg border p-4 md:grid-cols-[160px_1fr_auto]">
              <select aria-label="Channel" className="focus-ring h-11 rounded-lg border border-input bg-card px-3 text-sm" value={t.channel} onChange={(e) => change(i, { channel: e.target.value as Template["channel"] })}>
                <option value="dm">Instagram DM</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option>
              </select>
              <Input aria-label="Title" placeholder="First message" maxLength={100} value={t.title} onChange={(e) => change(i, { title: e.target.value })} />
              <Button type="button" variant="ghost" onClick={() => set({ templates: templates.filter((_, j) => j !== i) })}>Remove</Button>
              <Textarea aria-label="Message" className="md:col-span-3" rows={4} maxLength={5000} value={t.body} onChange={(e) => change(i, { body: e.target.value })} />
              {(!t.title.trim() || !t.body.trim()) && <p className="text-small text-destructive md:col-span-3">Add a title and a message.</p>}
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => set({ templates: [...templates, { channel: "dm", title: "", body: "" }] })}>Add template</Button>
        </div>
      </Panel>
      <Panel title="Guidelines" note="How to pick and approach creators. Analysts can read this.">
        <div className="p-5 pt-1"><Textarea aria-label="Guidelines" rows={8} maxLength={20_000} value={c.guidelines ?? ""} onChange={(e) => set({ guidelines: e.target.value })} /></div>
      </Panel>
    </>
  );
}
