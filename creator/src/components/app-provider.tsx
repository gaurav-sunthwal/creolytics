"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { firebaseAuth, firebaseEnabled } from "@/lib/firebase";
import { restore } from "@/lib/session";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } } }));
  useEffect(() => {
    if (!firebaseEnabled) return;
    // Firebase's first anonymous event is initialization. Clearing the query
    // cache then cancels Instagram discovery and the OAuth return mid-flight.
    let previous: string | null | undefined;
    return onAuthStateChanged(firebaseAuth(), user => {
      const uid = user?.uid ?? null;
      if (previous && previous !== uid) {
        queries.clear();
        if (!uid) queries.setQueryData(["session"], null);
      }
      previous = uid;
    });
  }, [queries]);
  return (
    <QueryClientProvider client={queries}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  );
}

/** Who is signed in. data is null when nobody is. */
export const useSession = () => useQuery({ queryKey: ["session"], queryFn: restore, staleTime: Infinity });
