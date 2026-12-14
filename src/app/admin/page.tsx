import type { Metadata } from "next";
import { Overview } from "@/components/admin/overview";

export const metadata: Metadata = { title: "Overview" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Overview />;
}
