"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Ban, Copy, MoreHorizontal, Pencil, RotateCcw, Search, SearchX } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Avatar } from "@/components/avatar";
import { QualityBadge, StatusChip } from "@/components/badges";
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
import { CATEGORIES, CITIES, CITY_INFO } from "@/data/mock/options";
import { useAction } from "@/hooks/use-action";
import { ago, count, inr, num } from "@/lib/format";
import { adminService } from "@/lib/services/admin";
import type { Creator } from "@/types";

const PAGE = 15;
const STATUSES = [{ value: "live", label: "Live" }, { value: "pending", label: "Pending" }, { value: "changes", label: "Changes requested" }, { value: "rejected", label: "Rejected" }, { value: "inactive", label: "Inactive" }];

export function Creators() {
  const query = useQuery({ queryKey: ["admin-creators"], queryFn: adminService.creators });
  const { data: duplicates = [] } = useQuery({ queryKey: ["duplicates"], queryFn: adminService.duplicates });
  const [f, setF] = useState({ q: "", category: "", city: "", status: "" });
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<Creator>();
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
          const rows = all.filter((c) => `${c.name} ${c.handle} ${c.verifiedBy}`.toLowerCase().includes(q) && (!f.category || c.category === f.category) && (!f.city || c.city === f.city) && (!f.status || c.status === f.status));
          return (
            <Panel>
              <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
                <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" /><Input aria-label="Search creators" placeholder="Name, handle or analyst" className="h-9 pl-9 md:text-sm" value={f.q} onChange={(e) => set({ q: e.target.value })} /></div>
                <FilterPill label="Category" value={f.category} options={CATEGORIES} onChange={(category) => set({ category })} />
                <FilterPill label="City" value={f.city} options={CITIES} onChange={(city) => set({ city })} />
                <FilterPill label="Status" value={f.status} options={STATUSES} onChange={(status) => set({ status })} />
                <p className="ml-auto text-small text-muted-foreground" aria-live="polite">{count(rows.length, "creator")}</p>
              </div>
              {rows.length ? (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent"><TableHead>Creator</TableHead><TableHead>Category</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Followers</TableHead><TableHead className="text-right">Quality</TableHead><TableHead className="text-right">Per reel</TableHead><TableHead>Analyst</TableHead><TableHead>Verified</TableHead><TableHead><span className="sr-only">Actions</span></TableHead></TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, limit).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={c.name} /><span><span className="block font-medium">{c.name}</span><span className="block text-small text-muted-foreground"><LiveHandle creator={c} base="/admin/lookup" /></span></span></span></TableCell>
                        <TableCell>{c.category}<span className="block text-small text-muted-foreground">{c.city}</span></TableCell>
                        <TableCell><StatusChip status={c.status} /></TableCell>
                        <TableCell className="text-right font-mono text-small">{num(c.followers)}</TableCell>
                        <TableCell className="text-right"><QualityBadge score={c.qualityScore} /></TableCell>
                        <TableCell className="text-right font-mono text-small">{inr(c.ratePerReel)}</TableCell>
                        <TableCell className="text-small">{c.verifiedBy}</TableCell>
                        <TableCell className="text-small text-muted-foreground">{ago(c.lastVerifiedAt)}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Options for ${c.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 p-1.5">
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
                <Empty icon={SearchX} title="No creators match" action={<Button variant="outline" onClick={() => set({ q: "", category: "", city: "", status: "" })}>Clear filters</Button>}>Try another name or remove a filter.</Empty>
              )}
              <ShowMore shown={limit} total={rows.length} onMore={() => setLimit(limit + PAGE)} />
            </Panel>
          );
        }}
      </Loaded>
      {editing && <EditDialog creator={editing} onClose={() => setEditing(undefined)} />}
      {merging && <MergeDialog group={merging} onClose={() => setMerging(undefined)} />}
    </>
  );
}

const schema = z.object({
  name: z.string().trim().min(2, "Enter a name."),
  category: z.enum(CATEGORIES), city: z.enum(CITIES),
  ratePerReel: z.number("Enter a rate.").positive("Enter a rate above 0."),
  ratePerStory: z.number("Enter 0 if there is no story rate.").min(0, "Enter 0 or more."),
  email: z.union([z.literal(""), z.email("Check this email address.")]),
  phone: z.string(),
});

function EditDialog({ creator: c, onClose }: { creator: Creator; onClose: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: c.name, category: c.category, city: c.city, ratePerReel: c.ratePerReel, ratePerStory: c.ratePerStory, email: "", phone: "" } });
  const save = useAction(adminService.editCreator, () => `${c.name} updated`);
  const choose = "focus-ring h-11 w-full rounded-lg border border-input bg-card px-3";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Edit {c.name}</DialogTitle><DialogDescription>@{c.handle}. Clients see the change right away.</DialogDescription></DialogHeader>
        <form noValidate className="grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit(({ email, phone, ...v }) => save.run([c.id, { ...v, tier: CITY_INFO[v.city].tier, ...(email && { email }), ...(phone.trim() && { phone: phone.trim() }) }], onClose))}>
          <Field id="ed-name" label="Name" error={errors.name?.message} className="sm:col-span-2"><Input id="ed-name" aria-invalid={!!errors.name} {...register("name")} /></Field>
          <Field id="ed-cat" label="Category"><select id="ed-cat" className={choose} {...register("category")}>{CATEGORIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
          <Field id="ed-city" label="City"><select id="ed-city" className={choose} {...register("city")}>{CITIES.map((x) => <option key={x}>{x}</option>)}</select></Field>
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
        <DialogHeader><DialogTitle>Which record do you want to keep?</DialogTitle><DialogDescription>The other one is removed for good. Clients who unlocked it keep access through the record that stays.</DialogDescription></DialogHeader>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Record to keep</legend>
          {pair.map((c) => (
            <label key={c.id} className="cursor-pointer rounded-xl border p-4 transition-colors has-checked:border-primary has-checked:bg-secondary/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
              <span className="flex items-start justify-between gap-2"><span className="font-medium break-all">@{c.handle}</span><input type="radio" name="keep" checked={keepId === c.id} onChange={() => setKeepId(c.id)} className="mt-1 accent-primary outline-none" /></span>
              <dl className="mt-3 space-y-1 text-small">
                {[["Followers", num(c.followers)], ["Per reel", inr(c.ratePerReel)], ["Analyst", c.verifiedBy], ["Verified", ago(c.lastVerifiedAt)]].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button loading={merge.busy} onClick={() => merge.run([keep.id, drop.id], onClose)}>Merge records</Button></div>
      </DialogContent>
    </Dialog>
  );
}
