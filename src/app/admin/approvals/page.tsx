import type { Metadata } from "next";
import { Suspense } from "react";
import { Approvals } from "@/components/admin/approvals";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Approvals" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Approvals /></Suspense>;
}
