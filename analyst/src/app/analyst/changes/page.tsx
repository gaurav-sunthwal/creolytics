import type { Metadata } from "next";
import { Entries } from "@/components/analyst/entries";

export const metadata: Metadata = { title: "Needs changes" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Entries only="changes" />;
}
