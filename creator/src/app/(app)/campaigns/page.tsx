import type { Metadata } from "next";
import { Campaigns } from "@/components/campaigns";

export const metadata: Metadata = { title: "Campaigns" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Campaigns />;
}
