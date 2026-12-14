"use client";

import { verifySteps } from "@/components/marketing/verify-steps";
import { VerifyVisual } from "@/components/marketing/visuals";

export function AuthAside() {
  return <div className="flex w-full max-w-lg justify-center rounded-2xl border bg-card p-8 shadow-[0_24px_64px_-24px_rgba(11,11,15,0.18)]"><VerifyVisual steps={verifySteps} /></div>;
}
