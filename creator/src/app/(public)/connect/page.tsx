import type { Metadata } from "next";
import { Suspense } from "react";
import { ConnectReturn } from "@/components/auth";
import { AuthCard } from "@/components/auth-card";
import { PageSkeleton } from "@/components/page";

// Instagram's and Google's redirect URL: the Meta app, the Google client and the API's CREATOR_URL name this page.
export const metadata: Metadata = { title: "Connecting your account", robots: { index: false } };
export const instant = false;

export default function Page({ searchParams }: PageProps<"/connect">) {
  return <AuthCard><Suspense fallback={<PageSkeleton />}><Return searchParams={searchParams} /></Suspense></AuthCard>;
}

async function Return({ searchParams }: { searchParams: PageProps<"/connect">["searchParams"] }) {
  const kept = Object.entries(await searchParams).filter((e): e is [string, string] => typeof e[1] === "string");
  return <ConnectReturn params={new URLSearchParams(kept).toString()} />;
}
