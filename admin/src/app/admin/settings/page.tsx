import type { Metadata } from "next";
import { AdminSettings } from "@/components/admin/settings";

export const metadata: Metadata = { title: "Settings" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <AdminSettings />;
}
