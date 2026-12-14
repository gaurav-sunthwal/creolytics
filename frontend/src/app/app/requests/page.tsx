import type { Metadata } from "next";
import { Suspense } from "react";
import { Requests } from "@/components/client/requests";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "List requests" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Requests /></Suspense>;
}
