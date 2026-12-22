import { useSyncExternalStore } from "react";

/** The platform the portal shows. One login can run an Instagram profile and a YouTube profile; every /creator call is about one of them. */
export type Platform = "instagram" | "youtube";
export const PLATFORMS: Record<Platform, { label: string; account: string; followers: string; where: string }> = {
  instagram: { label: "Instagram", account: "Instagram account", followers: "followers", where: "bio" },
  youtube: { label: "YouTube", account: "YouTube channel", followers: "subscribers", where: "channel description" },
};

const KEY = "creator-platform";
const listeners = new Set<() => void>();
const read = (): Platform => (typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "youtube" ? "youtube" : "instagram");

export const currentPlatform = read;
export function setPlatform(p: Platform) {
  localStorage.setItem(KEY, p);
  listeners.forEach((l) => l());
}
export const usePlatform = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), read, () => "instagram" as Platform);
