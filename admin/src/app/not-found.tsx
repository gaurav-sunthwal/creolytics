import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { Footer } from "@/components/marketing/footer";
import { Navbar } from "@/components/marketing/navbar";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="marketing">
      <Navbar />
      <main id="main" className="wrap flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
        <SearchX className="size-10 text-primary" strokeWidth={1.5} />
        <h1 className="mt-6 text-h2">We can&apos;t find that page</h1>
        <p className="mt-3 max-w-md text-lead text-body">The link may be old, or the address may have a typo.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Button asChild><Link href="/">Go to the home page</Link></Button><Button asChild variant="outline"><Link href="/free-tools">Free tools</Link></Button></div>
      </main>
      <Footer />
    </div>
  );
}
