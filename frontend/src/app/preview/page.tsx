import type { Metadata } from "next";
import { CreatorPreview } from "@/components/creator-preview";

// Shown inside the creator portal. no-referrer is a second guard for the key in the link.
export const metadata: Metadata = { title: "See as a brand", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function Page() {
  return <main className="marketing min-h-dvh p-3 sm:p-5"><CreatorPreview /></main>;
}
