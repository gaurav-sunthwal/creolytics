import type { Metadata } from "next";
import { Entries } from "@/components/analyst/entries";

export const metadata: Metadata = { title: "My entries" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Entries />;
}
