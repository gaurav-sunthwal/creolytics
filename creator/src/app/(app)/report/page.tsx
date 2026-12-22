import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page";
import { Report } from "@/components/report";

export const metadata: Metadata = { title: "Analytics" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Report /></Suspense>;
}
