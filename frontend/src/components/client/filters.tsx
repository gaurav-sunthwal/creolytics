"use client";

import { useQuery } from "@tanstack/react-query";
import { Field } from "@/components/field";
import { FilterPill } from "@/components/filter-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { CATEGORIES, CITIES, GENDERS, LANGUAGES } from "@/data/mock/options";
import { api, apiEnabled } from "@/lib/api";
import { inrShort, num } from "@/lib/format";
import type { Filters } from "@/types";

type Set = (patch: Partial<Filters>) => void;
type NumberKey = { [K in keyof Filters]: Filters[K] extends number | null ? K : never }[keyof Filters];

const asNumber = (v: string) => (v === "" ? null : Number(v));
const steps = (values: number[], label: (n: number) => string) => values.map((n) => ({ value: String(n), label: label(n) }));

/** The categories that have live creators. */
export function useCategories(): string[] {
  const { data } = useQuery({ queryKey: ["categories"], queryFn: () => api<string[]>("/creators/categories"), enabled: apiEnabled });
  return data ?? (apiEnabled ? [] : CATEGORIES);
}

/** The filters people reach for most, always visible. */
export function QuickFilters({ f, set }: { f: Filters; set: Set }) {
  const categories = useCategories();
  return (
    <>
      <FilterPill label="Category" value={f.category} options={categories} onChange={(category) => set({ category })} />
      <FilterPill label="City" value={f.city} options={CITIES} onChange={(city) => set({ city })} />
      <FilterPill label="Language" value={f.language} options={LANGUAGES} onChange={(language) => set({ language })} />
      <FilterPill label="Price" value={f.maxPrice?.toString() ?? ""} options={withCurrent(f.maxPrice, steps([5e3, 1e4, 25e3, 5e4, 1e5], (n) => `Under ${inrShort(n)}`), (n) => `Under ${inrShort(n)}`)} onChange={(v) => set({ maxPrice: asNumber(v) })} />
      <FilterPill label="Score" value={f.minQuality?.toString() ?? ""} options={withCurrent(f.minQuality, steps([60, 70, 80, 90], (n) => `${n} or higher`), (n) => `${n} or higher`)} onChange={(v) => set({ minQuality: asNumber(v) })} />
    </>
  );
}

/** Keeps a custom value from the panel visible in the pill. */
const withCurrent = (current: number | null, options: { value: string; label: string }[], label: (n: number) => string) =>
  current === null || options.some((o) => o.value === String(current)) ? options : [{ value: String(current), label: label(current) }, ...options];

/** A short label for each active filter that the quick pills don't show. */
export function activeFilters(f: Filters): { label: string; clear: Partial<Filters> }[] {
  const out: { label: string; clear: Partial<Filters> }[] = [];
  const add = (on: unknown, label: string, clear: Partial<Filters>) => on !== null && on !== "" && on !== false && out.push({ label, clear });
  add(f.tier, f.tier, { tier: "" });
  add(f.gender, f.gender, { gender: "" });
  add(f.minFollowers, `${num(f.minFollowers ?? 0)}+ followers`, { minFollowers: null });
  add(f.maxFollowers, `Under ${num(f.maxFollowers ?? 0)} followers`, { maxFollowers: null });
  add(f.minViews, `${num(f.minViews ?? 0)}+ reel views`, { minViews: null });
  add(f.minEngagement, `${f.minEngagement}%+ engagement`, { minEngagement: null });
  add(f.maxFake, `Under ${f.maxFake}% fake`, { maxFake: null });
  add(f.minPrice, `From ${inrShort(f.minPrice ?? 0)}`, { minPrice: null });
  add(f.joined, "Takes offers here", { joined: false });
  add(f.clear, "No warning signs", { clear: false });
  add(f.rising, "Rising", { rising: false });
  add(f.recent, "Verified in 30 days", { recent: false });
  return out;
}

export function FilterSheet({ f, set, total, onClear, onClose }: { f: Filters; set: Set; total: number; onClear: () => void; onClose: () => void }) {
  const number = (key: NumberKey, label: string, placeholder: string, max?: number) => (
    <Field id={key} label={label}>
      <Input id={key} type="number" inputMode="numeric" min={0} max={max} placeholder={placeholder} value={f[key] ?? ""} onChange={(e) => set({ [key]: e.target.value === "" ? null : Math.max(0, e.target.valueAsNumber) })} />
    </Field>
  );
  const choice = (key: "tier" | "gender", label: string, options: string[]) => (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={f[key] === o} onClick={() => set({ [key]: f[key] === o ? "" : o })} className="focus-ring touch-target min-h-9 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover aria-pressed:bg-secondary aria-pressed:text-primary">{o}</button>
        ))}
      </div>
    </fieldset>
  );
  const toggle = (key: "rising" | "recent" | "clear" | "joined", label: string, note: string) => (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={f[key]} onChange={(e) => set({ [key]: e.target.checked })} className="focus-ring mt-1 size-4 accent-primary" />
      <span><span className="block text-sm font-medium">{label}</span><span className="block text-small text-muted-foreground">{note}</span></span>
    </label>
  );
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full! gap-0 sm:max-w-md!">
        <SheetTitle className="border-b p-5 text-lg font-semibold">All filters</SheetTitle>
        <SheetDescription className="sr-only">Results update as you change each filter</SheetDescription>
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <div className="flex flex-wrap gap-2"><QuickFilters f={f} set={set} /></div>
          {choice("tier", "City tier", ["Metro", "Tier 2"])}
          {choice("gender", "Gender", GENDERS)}
          <div className="grid grid-cols-2 gap-4">
            {number("minFollowers", "Followers from", "5000")}
            {number("maxFollowers", "Followers to", "200000")}
            {number("minPrice", "Reel price from (₹)", "1500")}
            {number("maxPrice", "Reel price to (₹)", "50000")}
            {number("minViews", "Reel views from", "10000")}
            {number("minEngagement", "Engagement from (%)", "3")}
            {!apiEnabled && number("maxFake", "Fake followers up to (%)", "15", 100)}
            {number("minQuality", "Score from", "70", 100)}
          </div>
          {apiEnabled && toggle("joined", "Takes offers here", "Creators who joined themselves. You can send them an offer and agree a price here")}
          {toggle("clear", "No warning signs", "No marks of bought followers, likes or views")}
          {toggle("rising", "Rising creators only", "Grew 8% or more in the last 30 days")}
          {toggle("recent", "Verified in the last 30 days", "Rates and contact checked recently")}
        </div>
        <div className="flex gap-2 border-t p-5"><Button variant="outline" onClick={onClear}>Clear all</Button><Button className="flex-1" onClick={onClose}>Show {total} {total === 1 ? "creator" : "creators"}</Button></div>
      </SheetContent>
    </Sheet>
  );
}
