"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PencilLine, TriangleAlert } from "lucide-react";
import { StatusChip } from "@/components/badges";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { day, num, pct, when } from "@/lib/format";
import { analystService } from "@/lib/services/analyst";
import { CONTACT_TYPES, SOURCES, type EntryDetail } from "@/types/portal";

const FIELDS: [string, string][] = [
  ["name", "Name"], ["city", "City"], ["state", "State"], ["subNiche", "Sub-niche"], ["youtubeUrl", "YouTube channel"], ["gender", "Gender"],
  ...CONTACT_TYPES.map((t): [string, string] => [`contacts.${t}`, `Contact: ${t.replace("_", " ")}`]),
];

export function EntryPage({ id }: { id: string }) {
  const query = useQuery({ queryKey: ["entry", id], queryFn: () => analystService.entry(id) });
  return <Loaded query={query}>{(e) => <EntryView e={e} />}</Loaded>;
}

function EntryView({ e }: { e: EntryDetail }) {
  const editable = e.status === "draft" || e.status === "changes";
  const correctable = ["pending", "review", "live"].includes(e.status);
  const rows: [string, React.ReactNode][] = [
    ["Niches", e.niches.join(", ")], ["Sub-niche", e.subNiche], ["Content", e.contentTypes.join(", ")], ["Languages", e.languages.join(", ")],
    ["Location", [e.city, e.state].filter(Boolean).join(", ")], ["Gender", e.gender], ["Payment", e.paymentTypes.join(", ")],
    ["Rate card", Object.entries(e.rateCard).map(([k, r]) => `${k} ₹${r.min ?? "?"}–${r.max ?? "?"}`).join(", ")],
    ["Collaborations", e.collabs.map((c) => c.brand).join(", ")],
    ["Consent", e.consent ? `${e.consent.given ? "Yes" : "No"}${e.consent.date ? `, ${day(e.consent.date)}` : ""}${e.consent.method ? `, ${e.consent.method}` : ""}` : ""],
    ["Followers", e.statsUnavailable ? "Unavailable" : num(e.followers)], ["Engagement", e.statsUnavailable ? "Unavailable" : pct(e.engagementRate)],
  ];
  return (
    <>
      <PageHeader title={e.handle ? `@${e.handle}` : "Untitled draft"} actions={editable && <Button asChild><Link href={`/analyst/add?edit=${e.id}`}><PencilLine /> {e.status === "changes" ? "Fix and resubmit" : "Edit draft"}</Link></Button>}>
        <StatusChip status={e.status} />
      </PageHeader>
      {e.reviewComment && <p className="mb-5 rounded-xl border bg-warning-soft px-5 py-3.5 text-small text-warning"><span className="font-medium">Admin:</span> {e.reviewComment}</p>}
      {Object.keys(e.fieldComments).length > 0 && (
        <Panel title="What to fix" className="mb-5">
          <ul className="space-y-2 p-5 pt-1">{Object.entries(e.fieldComments).map(([k, v]) => <li key={k} className="text-small"><span className="font-medium">{k}:</span> {v}</li>)}</ul>
        </Panel>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Panel title="Details">
            <dl className="grid gap-x-6 gap-y-3 p-5 pt-1 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5">{v || "—"}</dd></div>)}</dl>
          </Panel>
          <Panel title="Contacts" note={e.status === "draft" ? "Visible to you until you submit." : "Hidden after submit. Only an admin can see them in full."}>
            <dl className="grid gap-x-6 gap-y-3 p-5 pt-1 sm:grid-cols-2">
              {CONTACT_TYPES.filter((t) => e.contacts[t]).map((t) => (
                <div key={t}><dt className="text-xs text-muted-foreground">{t.replace("_", " ")} · {SOURCES.find(([v]) => v === e.contactSources[t])?.[1] ?? ""}</dt><dd className="mt-0.5 font-mono">{e.contacts[t]}</dd></div>
              ))}
            </dl>
          </Panel>
          {correctable && <CorrectionForm id={e.id} />}
        </div>
        <div className="space-y-5">
          {e.flags.length > 0 && (
            <Panel title="Flags for the reviewer"><ul className="space-y-2 p-5 pt-1">{e.flags.map((f) => <li key={f} className="flex gap-2 text-small text-warning"><TriangleAlert className="mt-0.5 size-4 shrink-0" /> {f}</li>)}</ul></Panel>
          )}
          <Panel title="History">
            <ol className="space-y-3 p-5 pt-1">
              {e.history.map((h, i) => (
                <li key={i} className="text-small"><span className="font-medium">{h.from ? `${h.from} → ${h.to}` : `Created as ${h.to}`}</span> <span className="text-muted-foreground">{when(h.at)}</span>{h.comment && <span className="block text-body">{h.comment}</span>}</li>
              ))}
            </ol>
          </Panel>
          {e.corrections.length > 0 && (
            <Panel title="Correction requests">
              <ul className="space-y-3 p-5 pt-1">
                {e.corrections.map((c) => (
                  <li key={c.id} className="text-small"><span className="font-medium">{c.field}</span> → <span className="font-mono">{String(c.value)}</span> <StatusChip status={c.status} />{c.comment && <span className="block text-body">Admin: {c.comment}</span>}</li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function CorrectionForm({ id }: { id: string }) {
  const [field, setField] = useState("city");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const propose = useAction(analystService.propose, () => ({ title: "Correction sent", description: "Nothing changes until an admin approves it." }));
  return (
    <Panel title="Propose a correction" note="Submitted and live entries change only when an admin approves.">
      <form className="grid gap-4 p-5 pt-1 sm:grid-cols-2" onSubmit={(ev) => { ev.preventDefault(); propose.run([id, { field, value, reason }], () => { setValue(""); setReason(""); }); }}>
        <Field id="cfield" label="Field">
          <select id="cfield" className="focus-ring h-10 w-full rounded-lg border bg-card px-3 text-sm" value={field} onChange={(e) => setField(e.target.value)}>{FIELDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
        <Field id="cvalue" label="New value"><Input id="cvalue" value={value} onChange={(e) => setValue(e.target.value)} /></Field>
        <Field id="creason" label="Why" className="sm:col-span-2"><Textarea id="creason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="The creator moved to Bengaluru in November" /></Field>
        <div className="sm:col-span-2 flex justify-end"><Button type="submit" loading={propose.busy} disabled={!value.trim() || reason.trim().length < 3}>Send for approval</Button></div>
      </form>
    </Panel>
  );
}
