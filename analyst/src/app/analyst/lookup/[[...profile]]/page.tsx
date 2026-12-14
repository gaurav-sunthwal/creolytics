import type { Metadata } from "next";
import { LookupPage } from "@/components/lookup-page";

export const metadata: Metadata = { title: "Look up" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page({ params }: PageProps<"/analyst/lookup/[[...profile]]">) {
  // The database holds Instagram creators only.
  return <LookupPage base="/analyst/lookup" params={params} action={(platform, handle) => (platform === "instagram" ? { label: "Add to database", href: `/analyst/add?handle=${handle}` } : null)} />;
}
