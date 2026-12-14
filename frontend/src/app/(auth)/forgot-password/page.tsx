import type { Metadata } from "next";
import { ForgotForm } from "@/components/marketing/auth-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function Page() {
  return <ForgotForm />;
}
