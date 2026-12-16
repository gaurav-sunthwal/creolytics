import type { Metadata } from "next";
import { Report } from "@/components/report";

export const metadata: Metadata = { title: "My report" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Report />;
}
