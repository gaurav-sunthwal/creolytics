import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return <div className="mx-auto max-w-md"><ForgotForm /></div>;
}
