import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { SharedReport } from "@/components/client/campaign-report";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Campaign results", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function Page() {
  return (
    <div className="min-h-dvh px-5 py-6">
      <div className="mx-auto max-w-5xl">
        <header><Link href="/" aria-label={`${site.name} home`} className="focus-ring inline-flex min-h-11 items-center rounded-lg"><Logo /></Link></header>
        <main className="py-8"><SharedReport /></main>
      </div>
    </div>
  );
}
