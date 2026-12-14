import type { Analyst, Client } from "../../types/index.ts";

export const analystRows: Analyst[] = [
  { id: "AN-01", name: "Meera Nair", email: "meera@team.example", avgMinutes: 11, weeklyTarget: 12, status: "active" },
  { id: "AN-02", name: "Rohit Verma", email: "rohit@team.example", avgMinutes: 14, weeklyTarget: 12, status: "active" },
  { id: "AN-03", name: "Ishita Paul", email: "ishita@team.example", avgMinutes: 9, weeklyTarget: 12, status: "active" },
  { id: "AN-04", name: "Farhan Siddiqui", email: "farhan@team.example", avgMinutes: 17, weeklyTarget: 10, status: "active" },
  { id: "AN-05", name: "Lakshmi Iyer", email: "lakshmi@team.example", avgMinutes: 12, weeklyTarget: 10, status: "active" },
];

/** `unlocks` are spread over the last two weeks. `burst` adds that many inside one hour, to trigger the abuse flag. */
export const clientRows: (Omit<Client, "credits" | "lastActiveAt" | "status"> & { unlocks: number; burst?: number; activeMinutesAgo: number })[] = [
  { id: "CL-1042", company: "Tara & Thread", type: "Brand", plan: "Growth", seats: 5, unlocks: 18, activeMinutesAgo: 4 },
  { id: "CL-1017", company: "Nimbu Beverages", type: "Brand", plan: "Growth", seats: 5, unlocks: 46, activeMinutesAgo: 52 },
  { id: "CL-1023", company: "Urban Kadhai", type: "Brand", plan: "Growth", seats: 5, unlocks: 31, activeMinutesAgo: 310 },
  { id: "CL-1029", company: "Volt Cartel Electronics", type: "Brand", plan: "Growth", seats: 5, unlocks: 14, burst: 40, activeMinutesAgo: 190 },
  { id: "CL-1036", company: "Pahadi Trails", type: "Brand", plan: "Starter", seats: 2, unlocks: 22, activeMinutesAgo: 1500 },
  { id: "CL-1008", company: "Hisaab Club", type: "Brand", plan: "Agency", seats: 15, unlocks: 49, activeMinutesAgo: 95 },
  { id: "CL-1051", company: "Banyan Street Media", type: "Agency", plan: "Agency", seats: 15, unlocks: 72, activeMinutesAgo: 18 },
  { id: "CL-1060", company: "Little Monsoon", type: "Brand", plan: "Starter", seats: 2, unlocks: 9, activeMinutesAgo: 4300 },
];

/** Sample monthly figures for the admin charts, oldest first. The last month is the current one. */
export const monthly = { revenue: [50_000, 75_000, 90_000, 120_000, 145_000, 170_000], signups: [1, 1, 2, 1, 2, 1] };
