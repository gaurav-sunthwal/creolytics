import type { Metadata } from "next";
import { Reverify } from "@/components/analyst/reverify";

export const metadata: Metadata = { title: "Re-verify queue" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Reverify />;
}
