import type { Metadata } from "next";
import { Billing } from "@/components/client/billing";

export const metadata: Metadata = { title: "Billing" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Billing />;
}
