import type { Metadata } from "next";
import { Onboarding } from "@/components/marketing/onboarding";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false } };

export default function Page() {
  return <Onboarding />;
}
