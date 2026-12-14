import type { Metadata } from "next";
import { Suspense } from "react";
import { AddCreator } from "@/components/analyst/add-creator";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Add creator" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><AddCreator /></Suspense>;
}
