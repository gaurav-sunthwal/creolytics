import type { Metadata } from "next";
import { AuthForm } from "@/components/auth";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return <div className="mx-auto max-w-md"><h1 className="mb-7 text-[32px] leading-tight">Log in</h1><AuthForm mode="login" /></div>;
}
