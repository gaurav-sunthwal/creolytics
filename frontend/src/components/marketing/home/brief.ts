import { costPerThousand, tableSamples } from "../samples.ts";

/** The example brief the homepage scroll works through. */
export const brief = { budget: 20_000, min: 10_000, max: 100_000 };

/** Creators inside the brief, cheapest per 1,000 views first. The heron picks the first. */
export const matches = tableSamples
  .filter(c => c.price <= brief.budget && c.followers >= brief.min && c.followers <= brief.max)
  .sort((a, b) => costPerThousand(a) - costPerThousand(b));
export const pick = matches[0];
