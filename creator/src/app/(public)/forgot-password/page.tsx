import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return <AuthCard><ForgotForm /></AuthCard>;
}
