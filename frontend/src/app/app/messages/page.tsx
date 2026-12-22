import type { Metadata } from "next";
import { Suspense } from "react";
import { MessagesPage } from "@/components/client/inbox";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Messages" };
export const instant = false;

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><MessagesPage /></Suspense>;
}
