import type { ClientCreator } from "../types/index.ts";

export type Row = Record<string, string | number>;
export type Field = { key: string; kind: string; label: string };
export type Group = { key: string; tab: string; title: string; fields: Field[] };
export type Kit = { values: Record<string, Row[] | null>; updated: string | null; verified: string | null; rates: Record<string, number>; groups: Group[] };

export function services(kit: Kit) {
  const base = [["reel", "Instagram Reel"], ["story", "Instagram Story"], ["post", "Photo post"], ["youtube", "YouTube video"]];
  const prices = kit.values.prices?.[0] ?? {};
  return [
    ...base.filter(([k]) => kit.rates[k]).map(([k, name]) => ({ name, price: kit.rates[k], note: "" })),
    ...(kit.values.packages ?? []).map(row => ({ name: String(row.name), price: +row.price, note: String(row.includes) })),
    ...(kit.groups.find(g => g.key === "prices")?.fields ?? []).filter(f => prices[f.key] != null).map(f => ({ name: f.label, price: +prices[f.key], note: "" })),
  ];
}

export function subtotal(items: { price: number }[], counts: Record<number, number>) {
  return items.reduce((sum, item, i) => sum + item.price * (counts[i] ?? 0), 0);
}

// A missing publication is normal for older records. Never borrow the sample,
// turn missing counts into zero, or treat an estimated price as a rate card.
export function profileKit(c: Pick<ClientCreator, "platform" | "ratePerReel" | "ratePerStory" | "estimated">, published: Kit | null): Kit {
  const rates = { ...published?.rates };
  const main = c.platform === "youtube" ? "youtube" : "reel";
  if (c.ratePerReel != null && c.ratePerReel > 0 && !c.estimated?.includes(`rate.${main}`)) rates[main] ??= c.ratePerReel;
  if (main === "reel" && c.ratePerStory != null && c.ratePerStory > 0 && !c.estimated?.includes("rate.story")) rates.story ??= c.ratePerStory;
  return {
    rates, groups: published?.groups ?? [], updated: published?.updated ?? null, verified: published?.verified ?? null,
    values: published?.values ?? {
      intro: null, booking: null, audience: null, mix: null, insights: null, formats: null, work: null,
      stories: null, brands: null, trust: null, prices: null, packages: null, costs: null, terms: null,
    },
  };
}
