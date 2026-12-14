import type { Metadata } from "next";
import { Unlocked } from "@/components/client/unlocked";

export const metadata: Metadata = { title: "Unlocked" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Unlocked />;
}
