import type { Metadata } from "next";
import { SignupForm } from "@/components/marketing/auth-forms";

export const metadata: Metadata = { title: "Start free", alternates: { canonical: "/signup" } };

export default function Page() {
  return <SignupForm />;
}
