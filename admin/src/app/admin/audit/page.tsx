import type { Metadata } from "next";
import { AuditLog } from "@/components/admin/audit-log";

export const metadata: Metadata = { title: "Audit log" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <AuditLog />;
}
