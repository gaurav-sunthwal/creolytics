import type { Metadata } from "next";
import { Suspense } from "react";
import { Discover } from "@/components/client/discover";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Discover" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Discover /></Suspense>;
}
