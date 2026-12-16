"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Ban, Copy, Eye, MoreHorizontal, Pencil, RotateCcw, Search, SearchX } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { CategorySelect, CreatorFacts, isIdle, platformName, type AnyCreator } from "@/components/admin/creator-facts";
import { Contacts } from "@/components/admin/entry-review";
import { CreatorLink } from "@/components/creator-link";
import { apiEnabled } from "@/lib/api";
import { portalService } from "@/lib/services/portal";
import { Avatar } from "@/components/avatar";
import { Chip, QualityBadge, StatusChip } from "@/components/badges";
import { Field } from "@/components/field";
import { FilterPill } from "@/components/filter-pill";
import { LiveHandle } from "@/components/live-handle";
import { Empty, Loaded, PageHeader, Panel } from "@/components/page";
import { ShowMore } from "@/components/show-more";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CITIES, CITY_INFO } from "@/data/mock/options";
import { useAction } from "@/hooks/use-action";
import { ago, count, num, pct, rate } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import type { Creator } from "@/types";

const PAGE = 15;
const NO_FILTERS = { q: "", platform: "", category: "", city: "", status: "", analyst: "" };
const STATUSES = [{ value: "live", label: "Live" }, { value: "pending", label: "Submitted" }, { value: "review", label: "In review" }, { value: "rejected", label: "Rejected" }, { value: "inactive", label: "Inactive" }];

export function Creators() {
  const query = useQuery({ queryKey: ["admin-creators"], queryFn: adminService.creators });
  const { data: duplicates = [] } = useQuery({ queryKey: ["duplicates"], queryFn: adminService.duplicates });
  const [f, setF] = useState(NO_FILTERS);
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<AnyCreator>();
  const [viewing, setViewing] = useState<AnyCreator>();
  const [merging, setMerging] = useState<Creator[]>();
  const toggle = useAction(adminService.setCreatorActive, (_, __, active) => (active ? "Creator is live again" : { title: "Creator deactivated", description: "Clients who unlocked it keep their access." }));
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setLimit(PAGE); };

  return (
    <>
      <PageHeader title="Creators">Every record in the database, whatever its status.</PageHeader>
      {duplicates.map((g) => (
        <div key={g[0].id} className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-5 py-4">
          <Copy className="size-5 text-primary" strokeWidth={1.75} /><p className="flex-1 basis-60"><span className="font-medium">{g[0].name} may be listed twice.</span> <span className="text-body">{g.map((c) => `@${c.handle}`).join(" and ")}</span></p>
          <Button size="sm" variant="outline" onClick={() => setMerging(g)}>Compare and merge</Button>
        </div>
      ))}
      <Loaded query={query}>
        {(all) => {
          const q = f.q.trim().toLowerCase().replace(/^@/, "");
          const values = (key: "category" | "city" | "verifiedBy") => [...new Set(all.map((c) => c[key]))].filter(Boolean).sort();
          const rows = (all as AnyCreator[]).filter((c) => `${c.name} ${c.handle} ${c.verifiedBy}`.toLowerCase().includes(q) && (!f.category || c.category === f.category) && (!f.city || c.city === f.city) && (!f.status || c.status === f.status) && (!f.platform || (c.platform ?? "instagram") === f.platform) && (!f.analyst || c.verifiedBy === f.analyst));
          return (
            <Panel>
              <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
                <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input aria-label="Search creators" placeholder="Name, handle or analyst" className="h-9 pl-9 md:text-sm" value={f.q} onChange={(e) => set({ q: e.target.value })} /></div>
                <FilterPill label="Platform" value={f.platform} options={["instagram", "youtube"].map((value) => ({ value, label: platformName(value) }))} onChange={(platform) => set({ platform })} />
                <FilterPill label="Category" value={f.category} options={values("category")} onChange={(category) => set({ category })} />
                <FilterPill label="City" value={f.city} options={values("city")} onChange={(city) => set({ city })} />
                <FilterPill label="Status" value={f.status} options={STATUSES} onChange={(status) => set({ status })} />
                <FilterPill label="Analyst" value={f.analyst} options={values("verifiedBy")} onChange={(analyst) => set({ analyst })} />
                <p className="ml-auto text-small text-muted-foreground" aria-live="polite">{count(rows.length, "creator")}</p>
              </div>
              {rows.length ? (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent"><TableHead>Creator</TableHead><TableHead>Category</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Followers</TableHead><TableHead className="text-right">Median views</TableHead><TableHead className="text-right">Engagement</TableHead><TableHead className="text-right">Quality</TableHead><TableHead className="text-right">Per reel</TableHead><TableHead>Analyst</TableHead><TableHead>Verified</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, limit).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={c.name} /><span><span className="block font-medium">{c.name}</span><span className="block text-small text-muted-foreground">{c.profileUrl ? <a href={c.profileUrl} target="_blank" rel="noreferrer" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">@{c.handle}</a> : <LiveHandle creator={c} base="/admin/lookup" />}</span></span></span></TableCell>
                        <TableCell>{c.category || "Not set"}<span className="block text-small text-muted-foreground">{[platformName(c.platform), c.city].filter(Boolean).join(", ")}</span></TableCell>
                        <TableCell><span className="flex flex-col items-start gap-1"><StatusChip status={c.status} />{isIdle(c) && <Chip tone="warn">Not posting</Chip>}{c.status === "live" && c.flags?.map((x) => <Chip key={x} tone="warn">{x}</Chip>)}</span></TableCell>
                        <TableCell className="text-right font-mono text-small">{num(c.followers)}</TableCell>
                        <TableCell className="text-right font-mono text-small">{c.metrics ? c.metrics.enough ? num(c.metrics.medianViews) : <span className="font-sans text-muted-foreground">Not enough recent posts</span> : num(c.avgReelViews)}</TableCell>
                        <TableCell className="text-right font-mono text-small">{pct(c.engagementRate)}</TableCell>
                        <TableCell className="text-right"><QualityBadge score={c.qualityScore} /></TableCell>
                        <TableCell className="text-right font-mono text-small">{rate(c)}</TableCell>
                        <TableCell className="text-small">{c.verifiedBy}</TableCell>
                        <TableCell className="text-small text-muted-foreground">{ago(c.lastVerifiedAt)}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Options for ${c.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 p-1.5">
                              <DropdownMenuItem className="py-2" onSelect={() => setViewing(c)}><Eye /> Details</DropdownMenuItem>
                              <DropdownMenuItem className="py-2" onSelect={() => setEditing(c)}><Pencil /> Edit</DropdownMenuItem>
                              {c.status === "inactive" ? <DropdownMenuItem className="py-2" onSelect={() => toggle.run([c.id, true])}><RotateCcw /> Reactivate</DropdownMenuItem> : <DropdownMenuItem className="py-2" disabled={c.status !== "live"} onSelect={() => toggle.run([c.id, false])}><Ban /> Deactivate</DropdownMenuItem>}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Empty icon={SearchX} title="No creators match" action={<Button variant="outline" onClick={() => set(NO_FILTERS)}>Clear filters</Button>}>Try another name or remove a filter.</Empty>
              )}
              <ShowMore shown={limit} total={rows.length} onMore={() => setLimit(limit + PAGE)} />
            </Panel>
          );
        }}
      </Loaded>
      {viewing && (
        <Dialog open onOpenChange={(o) => !o && setViewing(undefined)}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader><DialogTitle>{viewing.name}</DialogTitle><DialogDescription>@{viewing.handle}. Added by {viewing.verifiedBy}, {ago(viewing.addedAt).toLowerCase()}</DialogDescription></DialogHeader>
            <CreatorFacts c={viewing} />
            {viewing.contacts && <Contacts e={{ id: viewing.id, contacts: viewing.contacts }} />}
            {apiEnabled && viewing.status !== "rejected" && viewing.status !== "inactive" && <div className="rounded-lg border p-4"><p className="mb-1 font-medium">Ask the creator</p><CreatorLink c={viewing} make={portalService.link} /></div>}
          </DialogContent>
        </Dialog>
      )}
      {editing && <EditDialog creator={editing} onClose={() => setEditing(undefined)} />}
      {merging && <MergeDialog group={merging} onClose={() => setMerging(undefined)} />}
    </>
  );
}

const schema = z.object({
  name: z.string().trim().min(2, "Enter a name."),
  category: z.string(), city: z.string().trim().max(60, "Use 60 characters or fewer."),
  ratePerReel: z.number("Enter 0 if there is no rate.").min(0, "Enter 0 or more."),
  ratePerStory: z.number("Enter 0 if there is no story rate.").min(0, "Enter 0 or more."),
  email: z.union([z.literal(""), z.email("Check this email address.")]),
  phone: z.string(),
});

function EditDialog({ creator: c, onClose }: { creator: AnyCreator; onClose: () => void }) {
  const { register, handleSubmit, control, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: c.name, category: c.category, city: c.city, ratePerReel: c.ratePerReel, ratePerStory: c.ratePerStory, email: "", phone: "" } });
  const save = useAction(adminService.editCreator, () => `${c.name} updated`);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit {c.name}</DialogTitle><DialogDescription>@{c.handle}. Clients see the change right away.</DialogDescription></DialogHeader>
        <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit(({ email, phone, category, ...v }) => save.run([c.id, { ...v, ...(category && { category }), ...(CITY_INFO[v.city] && { tier: CITY_INFO[v.city].tier }), ...(email && { email }), ...(phone.trim() && { phone: phone.trim() }) }], onClose))}>
          <Field id="ed-name" label="Name" error={errors.name?.message} className="sm:col-span-2"><Input id="ed-name" aria-invalid={!!errors.name} {...register("name")} /></Field>
          <Field id="ed-cat" label="Category"><Controller control={control} name="category" render={({ field }) => <CategorySelect id="ed-cat" value={field.value} onChange={field.onChange} />} /></Field>
          <Field id="ed-city" label="City" error={errors.city?.message}><Input id="ed-city" list="cities" aria-invalid={!!errors.city} {...register("city")} /><datalist id="cities">{CITIES.map((x) => <option key={x} value={x} />)}</datalist></Field>
          <Field id="ed-reel" label="Rate per reel (₹)" error={errors.ratePerReel?.message}><Input id="ed-reel" type="number" aria-invalid={!!errors.ratePerReel} {...register("ratePerReel", { valueAsNumber: true })} /></Field>
          <Field id="ed-story" label="Rate per story (₹)" error={errors.ratePerStory?.message}><Input id="ed-story" type="number" aria-invalid={!!errors.ratePerStory} {...register("ratePerStory", { valueAsNumber: true })} /></Field>
          <Field id="ed-email" label="Email" hint="Hidden. Type only to replace it." error={errors.email?.message}><Input id="ed-email" type="email" placeholder={c.email || "Not set"} aria-invalid={!!errors.email} {...register("email")} /></Field>
          <Field id="ed-phone" label="Phone"><Input id="ed-phone" type="tel" placeholder={c.phone || "Not set"} {...register("phone")} /></Field>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={save.busy}>Save changes</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MergeDialog({ group, onClose }: { group: Creator[]; onClose: () => void }) {
  const [keepId, setKeepId] = useState(group[0].id);
  // Merges one pair at a time. A third copy shows up again as its own suggestion.
  const pair = group.slice(0, 2);
  const keep = pair.find((c) => c.id === keepId)!;
  const drop = pair.find((c) => c.id !== keepId)!;
  const merge = useAction(adminService.merge, () => ({ title: "Duplicates merged", description: `Unlocks and shortlists now point to @${keep.handle}.` }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Which record do you want to keep?</DialogTitle><DialogDescription>The other one is archived. Clients who unlocked it keep access through the record that stays.</DialogDescription></DialogHeader>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Record to keep</legend>
          {pair.map((c) => (
            <label key={c.id} className="cursor-pointer rounded-xl border p-4 transition-colors has-checked:border-primary has-checked:bg-secondary/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
              <span className="flex items-start justify-between gap-2"><span className="font-medium break-all">@{c.handle}</span><input type="radio" name="keep" checked={keepId === c.id} onChange={() => setKeepId(c.id)} className="mt-1 accent-primary outline-none" /></span>
              <dl className="mt-3 space-y-1 text-small">
                {[["Followers", num(c.followers)], ["Per reel", rate(c)], ["Analyst", c.verifiedBy], ["Verified", ago(c.lastVerifiedAt)]].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={merge.busy} onClick={() => merge.run([keep.id, drop.id], onClose)}>Merge records</Button></div>
      </DialogContent>
    </Dialog>
  );
}
