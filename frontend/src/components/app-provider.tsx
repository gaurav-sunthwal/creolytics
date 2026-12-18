"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { plans } from "@/config/site";
import { getMe, getPlans } from "@/lib/api";
import { getSession, subscribe, type Session } from "@/lib/session";

const SessionContext = createContext<Session | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSession, () => null);
  const [queries] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } } }),
  );
  // A different person signed in: drop everything cached for the last one, so none of it shows even for a moment,
  // and refetch what is on screen. Skipped on first load, when the role only arrives from storage.
  const role = session?.role;
  const lastRole = useRef(role);
  useEffect(() => {
    if (lastRole.current !== undefined && lastRole.current !== role) void queries.resetQueries();
    lastRole.current = role;
  }, [queries, role]);
  return (
    <QueryClientProvider client={queries}>
      <MotionConfig reducedMotion="user">
        <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
      </MotionConfig>
    </QueryClientProvider>
  );
}

/** Null until the browser has read the saved sign-in. */
export const useSession = () => useContext(SessionContext);

/** The signed-in person. Undefined while it loads. */
export const useMe = (enabled = true) => useQuery({ queryKey: ["me"], queryFn: getMe, enabled }).data;

/** Their brand or agency. */
export const useClient = (enabled = true) => useMe(enabled)?.client ?? undefined;

/** Plans with any price or credit change an admin has saved. */
export function usePlans() {
  const { data } = useQuery({ queryKey: ["plans"], queryFn: getPlans, staleTime: 5 * 60_000 });
  return plans.map((p) => ({ ...p, ...data?.find((x) => x.name === p.name) }));
}
