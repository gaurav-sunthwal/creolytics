import type { Metadata } from "next";
import { Guide } from "@/components/analyst/guide";

export const metadata: Metadata = { title: "Outreach templates" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Guide part="templates" />;
}
