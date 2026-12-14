import type { Metadata } from "next";
import { ForgotForm } from "@/components/marketing/auth-forms";

export const metadata: Metadata = { title: "Reset password", alternates: { canonical: "/forgot-password" } };

export default function Page() {
  return <ForgotForm />;
}
