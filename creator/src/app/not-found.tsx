import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-title">We can&apos;t find that page</h1>
      <p className="mt-2 mb-6 text-body">The link may be old, or the address may have a typo.</p>
      <Button asChild><Link href="/home">Go to my home</Link></Button>
    </main>
  );
}
