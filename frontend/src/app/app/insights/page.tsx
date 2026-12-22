import type { Metadata } from "next";
import { Insights } from "@/components/client/insights";

export const metadata: Metadata = { title: "Reports and trends" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Insights />;
}
