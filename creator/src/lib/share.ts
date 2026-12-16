/** Turns what a creator typed on their link into the API's shape, or says what to fix. The server checks everything again. */
export const AGES = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;

export type ShareForm = {
  rates: Record<string, string>;
  women: string;
  men: string;
  ages: Record<string, string>;
  cities: { name: string; pct: string }[];
};
export type SharedAudience = { women?: number; men?: number; ages?: Record<string, number>; cities?: { name: string; pct: number }[] };

const percent = (s: string) => {
  const n = Number(s.replace("%", "").trim());
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(`"${s}" isn't a percentage. Use a number from 0 to 100.`);
  return n;
};

export function readShare(f: ShareForm): { rates: Record<string, number>; audience: SharedAudience } {
  const rates = Object.fromEntries(Object.entries(f.rates).filter(([, v]) => v.trim()).map(([k, v]) => {
    const digits = v.replace(/[₹,\s]/g, "");
    if (!/^\d+$/.test(digits) || +digits < 1 || +digits > 100_000_000) throw new Error(`Type the full price in rupees, like 25000, not "${v.trim()}".`);
    return [k, +digits];
  }));
  const ages = Object.fromEntries(Object.entries(f.ages).filter(([, v]) => v.trim()).map(([k, v]) => [k, percent(v)]));
  const cities = f.cities.filter((c) => c.name.trim() || c.pct.trim()).map((c) => {
    if (!c.name.trim() || !c.pct.trim()) throw new Error("Give each city a name and a percentage.");
    return { name: c.name.trim(), pct: percent(c.pct) };
  });
  const audience: SharedAudience = {
    ...(f.women.trim() && { women: percent(f.women) }), ...(f.men.trim() && { men: percent(f.men) }),
    ...(Object.keys(ages).length && { ages }), ...(cities.length && { cities }),
  };
  // Platforms round each number, so a total can land a little over 100.
  for (const [what, total] of [["Women and men", (audience.women ?? 0) + (audience.men ?? 0)], ["The ages", sum(Object.values(ages))], ["The cities", sum(cities.map((c) => c.pct))]] as const)
    if (total > 102) throw new Error(`${what} add up to more than 100%.`);
  if (!Object.keys(rates).length && !Object.keys(audience).length) throw new Error("Add your price or your audience numbers first.");
  return { rates, audience };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
