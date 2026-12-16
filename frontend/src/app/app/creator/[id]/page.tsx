import type { Metadata } from "next";
import { Suspense } from "react";
import { CreatorPage } from "@/components/client/creator-page";
import { PageSkeleton } from "@/components/page";

export const metadata: Metadata = { title: "Creator report" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page({ params }: PageProps<"/app/creator/[id]">) {
  return <Suspense fallback={<PageSkeleton />}><Report params={params} /></Suspense>;
}

async function Report({ params }: { params: Promise<{ id: string }> }) {
  return <CreatorPage id={(await params).id} />;
}
