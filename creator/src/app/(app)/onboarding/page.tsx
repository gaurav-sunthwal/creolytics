import type { Metadata } from "next";
import { Onboarding } from "@/components/onboarding";

export const metadata: Metadata = { title: "Finish your profile" };
// The sign-in check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page() {
  return <Onboarding />;
}
