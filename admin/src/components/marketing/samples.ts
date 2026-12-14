import { mockCreators } from "@/data/mock/creators";

// Built for a fixed "now" of 0, so the server and the browser agree. Show ages from these, never dates.
const all = mockCreators(0);
export const samples = all.filter((c) => c.status === "live");
export const sample = (id: string) => all.find((c) => c.id === id)!;
export const daysSinceCheck = (c: { lastVerifiedAt: number }) => Math.max(1, Math.round(-c.lastVerifiedAt / 86_400_000));
