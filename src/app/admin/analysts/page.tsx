import type { Metadata } from "next";
import { Analysts } from "@/components/admin/analysts";

export const metadata: Metadata = { title: "Analysts" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Analysts />;
}
