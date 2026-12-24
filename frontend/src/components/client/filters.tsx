"use client";

import { useQuery } from "@tanstack/react-query";
import { Field } from "@/components/field";
import { FilterPill } from "@/components/filter-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { CITIES, GENDERS, LANGUAGES } from "@/config/options";
import { api } from "@/lib/api";
import { inrShort, num } from "@/lib/format";
import type { Filters } from "@/types";

type Set = (patch: Partial<Filters>) => void;
type NumberKey = { [K in keyof Filters]: Filters[K] extends number | null ? K : never }[keyof Filters];

const asNumber = (v: string) => (v === "" ? null : Number(v));
const steps = (values: number[], label: (n: number) => string) => values.map((n) => ({ value: String(n), label: label(n) }));

/** The categories that have live creators. */
export function useCategories(): string[] {
  const { data } = useQuery({ queryKey: ["categories"], queryFn: () => api<string[]>("/creators/categories") });
  return data ?? [];
}

/** The filters people reach for most, always visible. */
export function QuickFilters({ f, set }: { f: Filters; set: Set }) {
  const categories = useCategories();
  return (
    <>
      <FilterPill label="Category" value={f.category} options={!f.category || categories.includes(f.category) ? categories : [f.category, ...categories]} onChange={(category) => set({ category })} />
      <FilterPill label="City" value={f.city} options={CITIES} onChange={(city) => set({ city })} />
      <FilterPill label="Language" value={f.language} options={LANGUAGES} onChange={(language) => set({ language })} />
      <FilterPill label="Unlocked price" value={f.maxPrice?.toString() ?? ""} options={withCurrent(f.maxPrice, steps([5e3, 1e4, 25e3, 5e4, 1e5], (n) => `Under ${inrShort(n)}`), (n) => `Under ${inrShort(n)}`)} onChange={(v) => set({ maxPrice: asNumber(v) })} />
      <FilterPill label="Score" value={f.minQuality?.toString() ?? ""} options={withCurrent(f.minQuality, steps([60, 70, 80, 90], (n) => `${n} or higher`), (n) => `${n} or higher`)} onChange={(v) => set({ minQuality: asNumber(v) })} />
    </>
  );
}

/** Keeps a custom value from the panel visible in the pill. */
const withCurrent = (current: number | null, options: { value: string; label: string }[], label: (n: number) => string) =>
  current === null || options.some((o) => o.value === String(current)) ? options : [{ value: String(current), label: label(current) }, ...options];

/** What a filter is called on screen, for the "remove it" hint when nothing matches. */
export function filterName(f: Filters, field: keyof Filters): string {
  const quick: Partial<Record<keyof Filters, string>> = {
    q: `"${f.q}"`, category: f.category, city: f.city, language: f.language,
    maxPrice: `Under ${inrShort(f.maxPrice ?? 0)}`, minQuality: `Score ${f.minQuality} or higher`,
  };
  return quick[field] ?? activeFilters(f).find((c) => field in c.clear)?.label ?? String(field);
}

/** A short label for each active filter that the quick pills don't show. */
export function activeFilters(f: Filters): { label: string; clear: Partial<Filters> }[] {
  const out: { label: string; clear: Partial<Filters> }[] = [];
  const add = (on: unknown, label: string, clear: Partial<Filters>) => on !== null && on !== "" && on !== false && out.push({ label, clear });
  add(f.tier, f.tier, { tier: "" });
  add(f.gender, f.gender, { gender: "" });
  add(f.minFollowers, `${num(f.minFollowers ?? 0)}+ followers`, { minFollowers: null });
  add(f.maxFollowers, `Under ${num(f.maxFollowers ?? 0)} followers`, { maxFollowers: null });
  add(f.minViews, `${num(f.minViews ?? 0)}+ video views`, { minViews: null });
  add(f.minEngagement, `${f.minEngagement}%+ engagement`, { minEngagement: null });
  add(f.maxFake, `Under ${f.maxFake}% fake`, { maxFake: null });
  add(f.minPrice, `From ${inrShort(f.minPrice ?? 0)}`, { minPrice: null });
  add(f.joined, "Takes offers here", { joined: false });
  add(f.clear, "No warning signs", { clear: false });
  add(f.rising, "Rising", { rising: false });
  add(f.recent, "Verified in 30 days", { recent: false });
  add(f.platform, f.platform === "youtube" ? "YouTube" : "Instagram", { platform: "" });
  add(f.caption, `Posts mention "${f.caption}"`, { caption: "" });
  add(f.bio, `Bio mentions "${f.bio}"`, { bio: "" });
  add(f.postedWithin, `Posted in ${f.postedWithin} days`, { postedWithin: null });
  add(f.hasEmail, "Has email", { hasEmail: false });
  add(f.hasPhone, "Has phone", { hasPhone: false });
  add(f.minGrowth, `Grew ${f.minGrowth}%+ in 30 days`, { minGrowth: null });
  add(f.brand, `Worked with ${f.brand}`, { brand: "" });
  add(f.noBrand, `Never worked with ${f.noBrand}`, { noBrand: "" });
  add(f.barter, "Accepts barter", { barter: false });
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
  const text = (key: "caption" | "bio" | "brand" | "noBrand", label: string, placeholder: string) => (
    <Field id={key} label={label}>
      <Input id={key} maxLength={60} placeholder={placeholder} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </Field>
  );
  const toggle = (key: "rising" | "recent" | "clear" | "joined" | "hasEmail" | "hasPhone" | "barter", label: string, note: string) => (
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
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Platform</legend>
            <div className="flex flex-wrap gap-2">
              {([["instagram", "Instagram"], ["youtube", "YouTube"]] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={f.platform === v} onClick={() => set({ platform: f.platform === v ? "" : v })} className="focus-ring touch-target min-h-9 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover aria-pressed:bg-secondary aria-pressed:text-primary">{label}</button>
              ))}
            </div>
          </fieldset>
          {choice("tier", "City tier", ["Metro", "Tier 2"])}
          {choice("gender", "Gender", GENDERS)}
          <div className="grid grid-cols-2 gap-4">
            {number("minFollowers", "Followers from", "5000")}
            {number("maxFollowers", "Followers to", "200000")}
            {number("minPrice", "Video price from (₹)", "1500")}
            {number("maxPrice", "Video price to (₹)", "50000")}
            {number("minViews", "Video views from", "10000")}
            {number("minEngagement", "Engagement from (%)", "3")}
            {number("minQuality", "Score from", "70", 100)}
            {number("minGrowth", "30-day growth from (%)", "5")}
            {number("postedWithin", "Posted in the last (days)", "14", 365)}
          </div>
          <div className="grid gap-4">
            {text("caption", "Words or #hashtag in their posts", "#skincare")}
            {text("bio", "Words in their bio", "dermatologist")}
            <div className="grid grid-cols-2 gap-4">
              {text("brand", "Worked with brand", "Nykaa")}
              {text("noBrand", "Never worked with", "Mamaearth")}
            </div>
          </div>
          {toggle("joined", "Takes offers here", "Creators who joined themselves. You can send them an offer and agree a price here")}
          {toggle("clear", "No warning signs", "No marks of bought followers, likes or views")}
          {toggle("rising", "Rising creators only", "Grew 8% or more in the last 30 days")}
          {toggle("recent", "Verified in the last 30 days", "Rates and contact checked recently")}
          {toggle("hasEmail", "Has an email", "We hold an email for them. It shows after an unlock")}
          {toggle("hasPhone", "Has a phone number", "We hold a phone or WhatsApp number. It shows after an unlock")}
          {toggle("barter", "Accepts barter", "Their posts show gifted or barter work")}
        </div>
        <div className="flex gap-2 border-t p-5"><Button variant="outline" onClick={onClear}>Clear all</Button><Button className="flex-1" onClick={onClose}>Show {total} {total === 1 ? "creator" : "creators"}</Button></div>
      </SheetContent>
    </Sheet>
  );
}
