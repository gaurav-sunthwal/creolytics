"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { plans } from "@/config/site";
import { apiEnabled, getPlans } from "@/lib/api";
import { getSnapshot, subscribe, type Snapshot } from "@/lib/db";

const SessionContext = createContext<Snapshot | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const [queries] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } } }),
  );
  // Demo data: any change refreshes what is on screen. With the API, actions refresh through useAction instead.
  useEffect(() => (apiEnabled ? undefined : subscribe(() => void queries.invalidateQueries())), [queries]);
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

/** Null until the browser has loaded the saved demo state. */
export const useSession = () => useContext(SessionContext);

/** Plans with any price or credit change an admin has saved. */
export function usePlans() {
  const session = useSession();
  const { data } = useQuery({ queryKey: ["plans"], queryFn: getPlans, enabled: apiEnabled, staleTime: 5 * 60_000 });
  const saved = apiEnabled ? data : session?.data.settings.plans;
  return plans.map((p) => ({ ...p, ...saved?.find((x) => x.name === p.name) }));
}
