import type { Metadata } from "next";
import { Suspense } from "react";
import { DealView } from "@/components/deal-view";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Deal" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page({ params }: PageProps<"/deals/[id]">) {
  return <Suspense fallback={<PageSkeleton />}><Deal params={params} /></Suspense>;
}

async function Deal({ params }: { params: Promise<{ id: string }> }) {
  return <DealView id={(await params).id} />;
}
