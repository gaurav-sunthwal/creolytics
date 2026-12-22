import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Deal } from "@/lib/deals";
import { usePlatform, type Platform } from "@/lib/platform";

export type State = "connect" | "unlisted" | "draft" | "checking" | "changes" | "live" | "hidden" | "closed";
export type Home = {
  platform: Platform; platforms: Partial<Record<Platform, { state: State; handle: string }>>;
  /** connected: we may read their audience from the platform itself. */
  state: State; handle: string; code: string | null; proof: "instagram" | "google" | "bio" | null; problem: string | null; connected: boolean; minFollowers: number; maxIdleDays: number;
  name: string | null; followers: number | null; score: number | null; agreed: boolean; statsAt: number | null;
  interest: { unlocked: number; unlockedThisMonth: number; shortlisted: number; asked: number } | null;
  deals: Partial<Record<Deal["status"], number>>;
};
export function useHome(enabled = true) {
  const platform = usePlatform();
  return useQuery({ queryKey: ["home", platform], queryFn: () => api<Home>(`/creator/home?platform=${platform}`), enabled });
}
/** Null until Instagram login is switched on. */
export const useInstagramUrl = () => useQuery({ queryKey: ["instagram-url"], queryFn: () => api<{ url: string | null }>("/creator/instagram/url"), staleTime: Infinity });
/** Null until Google sign-in for YouTube is switched on. */
export const useYouTubeUrl = () => useQuery({ queryKey: ["youtube-url"], queryFn: () => api<{ url: string | null }>("/creator/youtube/url"), staleTime: Infinity });
