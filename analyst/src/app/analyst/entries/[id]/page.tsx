import type { Metadata } from "next";
import { EntryPage } from "@/components/analyst/entry";

export const metadata: Metadata = { title: "Entry" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default async function Page({ params }: PageProps<"/analyst/entries/[id]">) {
  return <EntryPage id={(await params).id} />;
}
