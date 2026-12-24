"use client";

import { useState } from "react";
import { useExampleCredit } from "@/hooks/use-example-credit";
import dynamic from "next/dynamic";
import { demoQuery, exampleListing, matchesDemo } from "@/lib/discover-demo";
import { useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Bookmark, ChevronLeft, ChevronRight, Columns3, LayoutGrid, ListPlus, Rows3, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { CompareDialog } from "@/components/client/compare";
import { CreatorCard } from "@/components/client/creator-card";
import { Checkbox, CreatorTable } from "@/components/client/creator-table";
import { activeFilters, FilterSheet, filterName, QuickFilters } from "@/components/client/filters";
import { SearchBox } from "@/components/client/search-box";
import { SiteResults } from "@/components/client/site-results";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { Field } from "@/components/field";
import { FilterPill } from "@/components/filter-pill";
import { ease } from "@/components/motion";
import { Empty, Loaded, PageHeader, Panel, TableSkeleton } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { count } from "@/lib/format";
import { noFilters, parseQuery } from "@/lib/search";
import { creatorService } from "@/lib/services/creators";
import { cn } from "@/lib/utils";
import type { ClientCreator, Filters, Sort } from "@/types";

const SampleDrawer = dynamic(() => import("./demo-profile").then(m => m.SampleDrawer));
const PAGE = 12;
const SORTS: { value: Sort; label: string }[] = [
  { value: "relevance", label: "Best match" }, { value: "followers", label: "Most followers" }, { value: "engagement", label: "Highest engagement" },
  { value: "quality", label: "Best quality" }, { value: "price", label: "Lowest price" }, { value: "newest", label: "Newest" },
];
const isSort = (s: string | null): s is Sort => SORTS.some((x) => x.value === s);

/** Remounts when the address changes, so a search from the top bar always starts clean. */
export function Discover() {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const sort = params.get("sort");
  return <DiscoverView key={params.toString()} initial={{ ...noFilters, ...(q && parseQuery(q)), joined: params.has("joined") }} initialSort={isSort(sort) ? sort : "relevance"} />;
}

function DiscoverView({ initial, initialSort }: { initial: Filters; initialSort: Sort }) {
  const [f, setF] = useState(initial);
  const [text, setText] = useState(initial.q);
  const [sort, setSort] = useState(initialSort);
  const [view, setView] = useState<"table" | "grid">("table");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [demoOpen, setDemoOpen] = useState(false);
  const { data: { person } } = useQuery(demoQuery);
  const { unlocked } = useExampleCredit(person.id);
  const sample = exampleListing(unlocked);
  const example = matchesDemo(f, page) ? sample : undefined;
  const [sheet, setSheet] = useState(false);
  const [naming, setNaming] = useState(false);
  const [comparing, setComparing] = useState<ClientCreator[]>([]);
  const queryClient = useQueryClient();
  // Selections can span pages, so look in every search page already loaded.
  const compare = () => {
    const seen = new Map(queryClient.getQueriesData<{ items: ClientCreator[] }>({ queryKey: ["search"] }).flatMap(([, d]) => d?.items ?? []).map((c) => [c.id, c]));
    setComparing(selected.flatMap((id) => seen.get(id) ?? []).slice(0, 5));
  };
  const { unlock, unlockingId, openProfile, listMenu, overlays } = useCreatorActions();
  const open = (id: string) => id === sample.id ? setDemoOpen(true) : openProfile(id);
  const purchase = (id: string) => id === sample.id ? setDemoOpen(true) : unlock(id);
  const query = useQuery({ queryKey: ["search", f, sort, page], queryFn: () => creatorService.search(f, sort, page, PAGE), placeholderData: keepPreviousData });
  const { data: saved = [] } = useQuery({ queryKey: ["saved-searches"], queryFn: creatorService.savedSearches });
  const removeSearch = useAction(creatorService.deleteSearch, () => "Saved search deleted");

  const set = (patch: Partial<Filters>) => { setF((old) => ({ ...old, ...patch })); setPage(1); };
  const search = (typed: string) => {
    const parsed = parseQuery(typed);
    set(parsed);
    // Words that became filters now show as pills, so the box keeps only what is left.
    setText(parsed.q ?? "");
  };
  const clear = () => { setF(noFilters); setText(""); setPage(1); };
  const chips = activeFilters(f);
  const quick = [f.category, f.city, f.language, f.maxPrice != null && `Up to ₹${f.maxPrice}`, f.minQuality != null && `Score ${f.minQuality}+`].filter(Boolean);
  const dirty = JSON.stringify(f) !== JSON.stringify(noFilters);
  const total = query.data?.total ?? 0;
  const widen = query.data?.widen;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeader title="Discover creators">Open a profile for free. Unlock private insights, rates and contacts for one credit.</PageHeader>
      {demoOpen && <SampleDrawer onClose={() => setDemoOpen(false)} />}
      <div className="mb-5 space-y-3">
        <form
          role="search" className="flex gap-2"
          onSubmit={(e) => { e.preventDefault(); search(text); }}
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-3 left-3.5 size-5 text-muted-foreground" strokeWidth={1.75} />
            <SearchBox aria-label="Search creators" className="pl-11" placeholder="Fitness in Pune" value={text} onChange={(v) => { setText(v); if (!v) set({ q: "" }); }} onSearch={search} onOpen={openProfile} />
          </div>
          <Button type="submit">Search</Button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden flex-wrap gap-2 sm:flex"><QuickFilters f={f} set={set} /></div>
          <button onClick={() => setSheet(true)} className={cn("focus-ring touch-target flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-small font-medium transition-colors hover:bg-subtle", chips.length > 0 && "border-primary text-primary")}>
            <SlidersHorizontal className="size-4" /> All filters{chips.length + quick.length > 0 && ` (${chips.length + quick.length})`}
          </button>
          {!!quick.length && <span className="text-small text-body sm:hidden">{quick.join(", ")}</span>}
          <AnimatePresence initial={false}>
            {chips.map((c) => (
              <motion.button
                key={c.label} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.18, ease }}
                onClick={() => set(c.clear)} aria-label={`Remove filter: ${c.label}`}
                className="focus-ring touch-target flex min-h-9 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-small font-medium text-primary hover:bg-secondary-hover"
              >
                {c.label} <X className="size-3.5" />
              </motion.button>
            ))}
          </AnimatePresence>
          {dirty && (
            <span className="ml-auto flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setNaming(true)}><Bookmark /> Save search</Button>
              <Button variant="ghost" size="sm" onClick={clear}>Clear</Button>
            </span>
          )}
        </div>
        {saved.length > 0 && (
          <details className="text-small">
            <summary className="focus-ring w-fit cursor-pointer rounded py-1 font-medium text-primary">Saved searches ({saved.length})</summary>
            <div className="mt-2 flex flex-wrap gap-2">
            {saved.map((s) => (
              <span key={s.id} className="flex items-center rounded-full border bg-card">
                <button className="focus-ring touch-target min-h-8 rounded-full pr-1 pl-3 font-medium hover:text-primary" onClick={() => { setF({ ...noFilters, ...s.filters }); setText(s.filters.q); setPage(1); }}>{s.name}</button>
                <button className="focus-ring touch-target flex size-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground" aria-label={`Delete saved search ${s.name}`} onClick={() => removeSearch.run([s.id])}><X className="size-3.5" /></button>
              </span>
            ))}
            </div>
          </details>
        )}
      </div>

      <Panel className={cn("transition-opacity", query.isPlaceholderData && "opacity-60")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <p className="font-medium" aria-live="polite">{query.data ? count(total, "creator") + (query.data.similarNames ? " with a similar name" : "") + (example ? " + 1 sample" : "") : query.error ? "Search unavailable" : "Searching"}</p>
          <div className="flex items-center gap-2">
            <FilterPill label="Sort by" value={sort} options={SORTS} onChange={(v) => { setSort(v as Sort); setPage(1); }} required />
            <Segmented label="View" className="max-xl:hidden" value={view} onChange={setView} options={[{ value: "table", label: <Rows3 className="size-4" />, name: "Table" }, { value: "grid", label: <LayoutGrid className="size-4" />, name: "Grid" }]} />
          </div>
        </div>
        {query.error && !query.data && example && <div className="bg-subtle p-4"><CreatorCard creator={example} onOpen={open} onUnlock={purchase} /></div>}
        <Loaded query={query} skeleton={<TableSkeleton rows={8} />}>
          {({ items }) =>
            !items.length && !example ? (
              widen ? (
                <Empty icon={SearchX} title="No creators match" action={<Button variant="outline" onClick={() => { set({ [widen.field]: noFilters[widen.field] }); if (widen.field === "q") setText(""); }}>Remove {filterName(f, widen.field)}</Button>}>
                  {filterName(f, widen.field)} rules out the most people. Without it, {count(widen.total, "creator")} match.
                </Empty>
              ) : (
                <Empty icon={SearchX} title="No creators match" action={<Button variant="outline" onClick={clear}>Clear filters</Button>}>Remove a filter or widen a range to see more people.</Empty>
              )
            ) : view === "table" ? (
              <CreatorTable example={example} creators={items} onOpen={open} onUnlock={purchase} unlockingId={unlockingId} selected={selected} onSelect={setSelected} actions={(c) => listMenu([c.id])} />
            ) : (
              <div className="grid gap-4 bg-subtle p-4 sm:grid-cols-2 xl:grid-cols-3">
                {example && <CreatorCard creator={example} onOpen={open} onUnlock={purchase} />}
                {items.map((c) => (
                  <CreatorCard key={c.id} creator={c} onOpen={openProfile} onUnlock={unlock} busy={unlockingId === c.id}>
                    <Checkbox label={`Select ${c.name}`} checked={selected.includes(c.id)} onChange={() => setSelected(selected.includes(c.id) ? selected.filter((x) => x !== c.id) : [...selected, c.id])} />
                  </CreatorCard>
                ))}
              </div>
            )
          }
        </Loaded>
        {pages > 1 && (
          <nav aria-label="Result pages" className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-small text-muted-foreground">
            <span>Page {page} of {pages}</span>
            <span className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft /> Previous</Button>
              <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <ChevronRight /></Button>
            </span>
          </nav>
        )}
      </Panel>
      <SiteResults f={f} byFollowers={sort === "followers"} shown={query.data?.items ?? []} onOpenOurs={openProfile} />

      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }} transition={{ duration: 0.25, ease }} className="fixed inset-x-0 bottom-5 z-20 mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-2 rounded-xl bg-dark py-2 pr-2 pl-4 text-sm text-white shadow-float lg:translate-x-32">
            {count(selected.length, "creator")} selected
            {listMenu(selected, <Button size="sm"><ListPlus /> Add to shortlist</Button>, () => setSelected([]))}
            {selected.length >= 2 && <Button size="sm" disabled={selected.length > 5} onClick={compare}><Columns3 /> {selected.length > 5 ? "Compare up to 5" : "Compare"}</Button>}
            <Button size="icon-sm" variant="dark" aria-label="Clear selection" onClick={() => setSelected([])}><X /></Button>
          </motion.div>
        )}
      </AnimatePresence>
      {overlays}
      {sheet && <FilterSheet f={f} set={set} total={total} onClear={clear} onClose={() => setSheet(false)} />}
      {comparing.length > 1 && <CompareDialog creators={comparing} onClose={() => setComparing([])} />}
      {naming && <SaveSearch filters={f} onClose={() => setNaming(false)} />}
    </>
  );
}

function SaveSearch({ filters, onClose }: { filters: Filters; onClose: () => void }) {
  const [name, setName] = useState([filters.category, filters.city].filter(Boolean).join(" in "));
  const save = useAction(creatorService.saveSearch, (_, saved) => `${saved} saved`);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Save this search</DialogTitle><DialogDescription>Open it again from Discover with one click.</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.run([name.trim(), filters], onClose); }}>
          <Field id="search-name" label="Name"><Input id="search-name" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Pune fitness, small budget" /></Field>
          <div className="flex justify-end"><Button type="submit" loading={save.busy} disabled={!name.trim()}>Save search</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
