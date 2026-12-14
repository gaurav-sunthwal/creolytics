import type { Metadata } from "next";
import { Clients } from "@/components/admin/clients";

export const metadata: Metadata = { title: "Clients" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Clients />;
}
