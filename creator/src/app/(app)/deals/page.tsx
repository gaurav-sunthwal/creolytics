import type { Metadata } from "next";
import { Deals } from "@/components/deals";

export const metadata: Metadata = { title: "My deals" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Deals />;
}
