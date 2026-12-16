import type { Metadata } from "next";
import { Suspense } from "react";
import { InstagramReturn } from "@/components/auth";
import { PageSkeleton } from "@/components/page";

// Instagram's redirect URL: the Meta app and the API's CREATOR_URL name this page.
export const metadata: Metadata = { title: "Connecting Instagram", robots: { index: false } };
export const instant = false;

export default function Page({ searchParams }: PageProps<"/connect">) {
  return <div className="mx-auto max-w-xl"><Suspense fallback={<PageSkeleton />}><Return searchParams={searchParams} /></Suspense></div>;
}

async function Return({ searchParams }: { searchParams: PageProps<"/connect">["searchParams"] }) {
  const kept = Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string");
  return <InstagramReturn params={new URLSearchParams(kept).toString()} />;
}
