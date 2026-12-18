import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return <div className="auth-card mx-auto w-full max-w-[470px]"><ForgotForm /></div>;
}
