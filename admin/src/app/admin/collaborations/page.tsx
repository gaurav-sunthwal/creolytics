import type { Metadata } from "next";
import { Collaborations } from "@/components/admin/collaborations";

export const metadata: Metadata = { title: "Collaborations" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Collaborations />;
}
