import type { Metadata } from "next";
import { ClientDashboard } from "@/components/client/dashboard";

export const metadata: Metadata = { title: "Dashboard" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <ClientDashboard />;
}
