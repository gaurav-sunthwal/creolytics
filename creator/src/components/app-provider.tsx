"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { firebaseAuth, firebaseEnabled } from "@/lib/firebase";
import { restore } from "@/lib/session";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } } }));
  // Signed out here, in another tab, or by the API: nothing of the last person may stay on screen or in memory.
  useEffect(() => (firebaseEnabled ? onAuthStateChanged(firebaseAuth(), (user) => { if (!user) { queries.clear(); queries.setQueryData(["session"], null); } }) : undefined), [queries]);
  return (
    <QueryClientProvider client={queries}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  );
}

/** Who is signed in. data is null when nobody is. */
export const useSession = () => useQuery({ queryKey: ["session"], queryFn: restore, staleTime: Infinity });
