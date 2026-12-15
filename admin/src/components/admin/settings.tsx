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
import { demoUsers } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { adminService } from "@/lib/services/admin";
import type { Role, Settings } from "@/types";

const ROLES = Object.keys(demoUsers) as Role[];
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

type Template = { channel: "dm" | "email" | "whatsapp"; title: string; body: string };
/** Analyst-portal settings, stored in the same row. Defaults match the server's. */
type Portal = {
  niches?: string[]; templates?: Template[]; guidelines?: string;
  quality?: { minFollowers: number; minEngagement: number; maxEngagement: number };
  limits?: { duplicateChecksPerDay: number; submissionsPerDay: number; statsLookupsPerDay: number };
};
const QUALITY = { minFollowers: 5000, minEngagement: 0.5, maxEngagement: 15 };
const LIMITS = { duplicateChecksPerDay: 100, submissionsPerDay: 60, statsLookupsPerDay: 200 };

function SettingsForm({ saved }: { saved: Settings & Portal }) {
  const [s, setS] = useState(saved);
  const quality = { ...QUALITY, ...s.quality };
  const limits = { ...LIMITS, ...s.limits };
  const templates = s.templates ?? [];
  const setTemplate = (i: number, patch: Partial<Template>) => setS({ ...s, templates: templates.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const save = useAction((v: Settings & Portal) => adminService.updateSettings(v), () => ({ title: "Settings saved", description: "Prices update on the public site in this browser." }));
  const dirty = JSON.stringify(s) !== JSON.stringify(saved);
  const badPlans = s.plans.some((p) => !Number.isInteger(p.credits) || p.credits < 1 || (p.price !== null && !(p.price > 0)));
  const badLimits = [s.flagPerHour, s.blockPerHour, s.reverifyDays, ...Object.values(limits)].some((n) => !Number.isInteger(n) || n < 1) || s.blockPerHour < s.flagPerHour
    || Object.values(quality).some((n) => Number.isNaN(n) || n < 0) || templates.some((t) => !t.title.trim() || !t.body.trim());
  const plan = (i: number, patch: Partial<Settings["plans"][number]>) => setS({ ...s, plans: s.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const limit = (key: "flagPerHour" | "blockPerHour" | "reverifyDays", label: string, hint: string) => (
    <Field id={key} label={label} hint={hint}><Input id={key} type="number" min={1} value={Number.isNaN(s[key]) ? "" : s[key]} onChange={(e) => setS({ ...s, [key]: e.target.valueAsNumber })} /></Field>
  );
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!badPlans && !badLimits) save.run([s]); }}>
      <Panel title="Plans and credit prices" note="Leave a price empty to show the ₹[PRICE] placeholder.">
        <div className="grid gap-4 p-5 pt-1 md:grid-cols-3">
          {s.plans.map((p, i) => (
            <fieldset key={p.name} className="space-y-4 rounded-lg border p-4 [&>legend+*]:clear-both">
              <legend className="float-left mb-4 w-full font-medium">{p.name}</legend>
              <Field id={`price-${p.name}`} label="Price a month (₹)"><Input id={`price-${p.name}`} type="number" min={1} placeholder="Not set" value={p.price ?? ""} onChange={(e) => plan(i, { price: e.target.value === "" ? null : e.target.valueAsNumber })} /></Field>
              <Field id={`credits-${p.name}`} label="Credits a month"><Input id={`credits-${p.name}`} type="number" min={1} value={Number.isNaN(p.credits) ? "" : p.credits} onChange={(e) => plan(i, { credits: e.target.valueAsNumber })} /></Field>
            </fieldset>
          ))}
        </div>
        {badPlans && <p role="alert" className="px-5 pb-5 text-small text-destructive">Prices and credits must be above 0, and credits must be whole numbers.</p>}
      </Panel>
      <Panel title="Rate limits">
        <div className="grid gap-5 p-5 pt-1 md:grid-cols-3">
          {limit("flagPerHour", "Flag after", "Unlocks in 1 hour that mark a client for review")}
          {limit("blockPerHour", "Block after", "Unlocks in 1 hour before more are refused")}
          {limit("reverifyDays", "Re-verify after", "Days since the last check")}
        </div>
        {badLimits && <p role="alert" className="px-5 pb-5 text-small text-destructive">Use whole numbers above 0, and keep the block limit at or above the flag limit.</p>}
      </Panel>
      <Panel title="Analyst portal" note="Niches for the add form, reviewer warnings and daily limits per analyst.">
        <div className="grid gap-5 p-5 pt-1 md:grid-cols-3">
          <Field id="niches" label="Niche list" hint="One per line" className="md:row-span-2">
            <Textarea id="niches" rows={8} value={(s.niches ?? []).join("\n")} onChange={(e) => setS({ ...s, niches: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} />
          </Field>
          {([["minFollowers", "Warn below followers", 1], ["minEngagement", "Warn below engagement %", 0.1], ["maxEngagement", "Warn above engagement %", 0.1]] as const).map(([k, label, step]) => (
            <Field key={k} id={k} label={label}><Input id={k} type="number" min={0} step={step} value={quality[k]} onChange={(e) => setS({ ...s, quality: { ...quality, [k]: e.target.valueAsNumber } })} /></Field>
          ))}
          {([["duplicateChecksPerDay", "Duplicate checks a day"], ["submissionsPerDay", "Submissions a day"], ["statsLookupsPerDay", "Stats look-ups a day"]] as const).map(([k, label]) => (
            <Field key={k} id={k} label={label}><Input id={k} type="number" min={1} value={limits[k]} onChange={(e) => setS({ ...s, limits: { ...limits, [k]: e.target.valueAsNumber } })} /></Field>
          ))}
        </div>
      </Panel>
      <Panel title="Outreach templates" note="Analysts can read and copy these, not change them.">
        <div className="space-y-4 p-5 pt-1">
          {templates.map((t, i) => (
            <div key={i} className="grid gap-3 rounded-lg border p-4 md:grid-cols-[160px_1fr_auto]">
              <select aria-label="Channel" className="focus-ring h-10 rounded-lg border bg-card px-3 text-sm" value={t.channel} onChange={(e) => setTemplate(i, { channel: e.target.value as Template["channel"] })}>
                <option value="dm">Instagram DM</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option>
              </select>
              <Input aria-label="Title" placeholder="First message" value={t.title} onChange={(e) => setTemplate(i, { title: e.target.value })} />
              <Button type="button" variant="ghost" onClick={() => setS({ ...s, templates: templates.filter((_, j) => j !== i) })}>Remove</Button>
              <Textarea aria-label="Message" className="md:col-span-3" rows={4} value={t.body} onChange={(e) => setTemplate(i, { body: e.target.value })} />
            </div>
          ))}
          <Button type="button" variant="outline" onClick={() => setS({ ...s, templates: [...templates, { channel: "dm", title: "", body: "" }] })}>Add template</Button>
        </div>
      </Panel>
      <Panel title="Guidelines" note="How to approach creators, what counts as consent, quality rules.">
        <div className="p-5 pt-1"><Textarea aria-label="Guidelines" rows={10} value={s.guidelines ?? ""} onChange={(e) => setS({ ...s, guidelines: e.target.value })} /></div>
      </Panel>
      <Panel title="Roles" note="Greyed switches are fixed. The server will enforce them.">
        <div className="border-t">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Permission</TableHead>{ROLES.map((r) => <TableHead key={r} className="text-center">{demoUsers[r].title}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {Object.entries(s.permissions).map(([name, roles]) => (
                <TableRow key={name}>
                  <TableCell className="font-medium">{name}</TableCell>
                  {ROLES.map((r) => <TableCell key={r} className="text-center"><Switch label={`${name}, ${demoUsers[r].title}`} checked={roles[r]} disabled={!EDITABLE.some(([n, role]) => n === name && role === r)} onChange={(on) => setS({ ...s, permissions: { ...s.permissions, [name]: { ...roles, [r]: on } } })} /></TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Panel>
      <div className="sticky bottom-4 flex items-center justify-end gap-2 rounded-2xl border bg-card p-3 shadow-float">
        <p className="mr-auto pl-2 text-small text-muted-foreground">{dirty ? "You have unsaved changes." : "Everything is saved."}</p>
        <Button type="button" variant="ghost" disabled={!dirty} onClick={() => setS(saved)}>Undo</Button>
        <Button type="submit" disabled={!dirty || badPlans || badLimits} loading={save.busy}>Save settings</Button>
      </div>
    </form>
  );
}
