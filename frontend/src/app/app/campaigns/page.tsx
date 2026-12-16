import type { Metadata } from "next";
import { Suspense } from "react";
import { Campaigns } from "@/components/client/campaigns";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Campaigns" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Campaigns /></Suspense>;
}
