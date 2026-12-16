import type { Metadata } from "next";
import { Leads } from "@/components/analyst/leads";

export const metadata: Metadata = { title: "Leads" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Leads />;
}
