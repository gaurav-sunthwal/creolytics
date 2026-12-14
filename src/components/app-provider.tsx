"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { plans } from "@/config/site";
import { getSnapshot, subscribe, type Snapshot } from "@/lib/db";

const SessionContext = createContext<Snapshot | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const [queries] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } } }),
  );
  // A real backend would invalidate after each request. Here any change to the mock data refreshes what is on screen.
  useEffect(() => subscribe(() => void queries.invalidateQueries()), [queries]);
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
  const saved = useSession()?.data.settings.plans;
  return plans.map((p) => ({ ...p, ...saved?.find((x) => x.name === p.name) }));
}
