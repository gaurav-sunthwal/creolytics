import type { Metadata } from "next";
import { LookupPage } from "@/components/lookup-page";

export const metadata: Metadata = { title: "Look up" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page({ params }: PageProps<"/app/lookup/[[...profile]]">) {
  return <LookupPage base="/app/lookup" params={params} action={() => ({ label: "Find creators with prices", href: "/app/discover" })} />;
}
