import type { Metadata } from "next";
import { Creators } from "@/components/admin/creators";

export const metadata: Metadata = { title: "Creators" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Creators />;
}
