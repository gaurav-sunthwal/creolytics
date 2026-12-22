import type { ClientCreator } from "../types/index.ts";

export const dashboardMetrics = {
  followers: "Followers",
  avgReelViews: "Avg. views",
  engagementRate: "Engagement",
  followerGrowth30d: "30-day growth",
  ratePerReel: "Rate",
};
export type Metric = keyof typeof dashboardMetrics;
export type DashboardSort = { metric: Metric; ascending: boolean };

/** Start with cheapest rates or highest metrics. A third click restores the service's order. */
export function nextSort(current: DashboardSort | undefined, metric: Metric): DashboardSort | undefined {
  const ascending = metric === "ratePerReel";
  if (current?.metric !== metric) return { metric, ascending };
  if (current.ascending === ascending) return { metric, ascending: !ascending };
}

export function sortCreators<T extends Pick<ClientCreator, Metric>>(creators: T[], sort?: DashboardSort) {
  if (!sort) return creators;
  const { metric, ascending } = sort;
  // A zero price means the creator didn't share a rate. Unknowns stay last in both directions.
  const value = (c: T) => metric === "ratePerReel" && !c.ratePerReel ? null : c[metric];
  return [...creators].sort((a, b) => {
    const left = value(a), right = value(b);
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return ascending ? left - right : right - left;
  });
}

/** Missing rates and credit-locked creators must not imply a free deliverable. */
export function shortlistCost<T extends Pick<ClientCreator, "unlocked" | "ratePerReel">>(creators: T[]) {
  const priced = creators.filter(c => c.unlocked && (c.ratePerReel ?? 0) > 0);
  const subtotal = priced.length ? priced.reduce((sum, c) => sum + (c.ratePerReel ?? 0), 0) : null;
  return { priced, subtotal };
}

export function matchesCreator(creator: Pick<ClientCreator, "name" | "handle" | "category" | "city">, search: string) {
  const words = [creator.name, creator.handle, creator.category, creator.city].join(" ").toLowerCase();
  return search.toLowerCase().trim().split(/\s+/).every(part => words.includes(part.replace(/^@/, "")));
}
