import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { site } from "@/config/site";

// Meta shows people this page after they ask it to have their data deleted.
export const metadata: Metadata = { title: "Your data is deleted", robots: { index: false } };

export default function Page() {
  return (
    <AuthCard>
      <h1>Your data is deleted</h1>
      <p className="mt-4 text-body">We deleted your contacts, prices, audience numbers and our access to your Instagram account. Brands can&apos;t find you any more. Write to us at {site.contact} with the code in this page&apos;s address if you have a question.</p>
    </AuthCard>
  );
}
