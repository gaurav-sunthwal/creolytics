import type { Metadata } from "next";
import { LoginForm } from "@/components/marketing/auth-forms";

export const metadata: Metadata = { title: "Log in", alternates: { canonical: "/login" } };

export default function Page() {
  return <LoginForm />;
}
