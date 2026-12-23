import type { Metadata } from "next";
import { AuthForm } from "@/components/auth";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return <AuthCard><h1>Welcome <em>back</em></h1><p className="mt-2.5 mb-7 text-body">Log in to your creator account.</p><AuthForm mode="login" /></AuthCard>;
}
