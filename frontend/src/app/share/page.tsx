import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { ShareForm } from "@/components/share-form";
import { site } from "@/config/site";

// no-referrer is a second guard for the key in the link.
export const metadata: Metadata = { title: "Confirm your details", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function Page() {
  return (
    <div className="marketing min-h-dvh px-5 py-6">
      <div className="mx-auto max-w-xl">
        <header><Link href="/" aria-label={`${site.name} home`} className="focus-ring inline-flex min-h-11 items-center rounded-lg"><Logo /></Link></header>
        <main className="py-8"><ShareForm /></main>
        <footer className="text-small text-muted-foreground"><Link href="/privacy" className="focus-ring rounded hover:text-foreground">Privacy</Link> and <Link href="/terms" className="focus-ring rounded hover:text-foreground">Terms</Link></footer>
      </div>
    </div>
  );
}
