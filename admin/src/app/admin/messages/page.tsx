import type { Metadata } from "next";
import { Messages } from "@/components/admin/messages";

export const metadata: Metadata = { title: "Messages" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Messages />;
}
