import type { Metadata } from "next";
import { Settings } from "@/components/settings";

export const metadata: Metadata = { title: "Settings" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Settings />;
}
