import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Deal } from "@/lib/deals";

export type State = "connect" | "unlisted" | "draft" | "checking" | "changes" | "live" | "hidden" | "closed";
export type Home = {
  state: State; handle: string; code: string | null; proof: "instagram" | "bio" | null; problem: string | null; instagramConnected: boolean; minFollowers: number;
  name: string | null; followers: number | null; score: number | null; agreed: boolean; statsAt: number | null;
  interest: { unlocked: number; unlockedThisMonth: number; shortlisted: number; asked: number } | null;
  deals: Partial<Record<Deal["status"], number>>;
};
export const useHome = (enabled = true) => useQuery({ queryKey: ["home"], queryFn: () => api<Home>("/creator/home"), enabled });
/** Null until Instagram login is switched on. */
export const useInstagramUrl = () => useQuery({ queryKey: ["instagram-url"], queryFn: () => api<{ url: string | null }>("/creator/instagram/url"), staleTime: Infinity });
