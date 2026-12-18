import type { Metadata } from "next";
import { AuthForm } from "@/components/auth";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return <div className="auth-card mx-auto w-full max-w-[470px]"><h1>Welcome back</h1><p className="mt-2 mb-7 text-body">Log in to your creator account.</p><AuthForm mode="login" /></div>;
}
