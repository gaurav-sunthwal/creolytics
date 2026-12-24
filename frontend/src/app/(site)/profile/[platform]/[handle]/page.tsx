import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileLoading, ProfileLookup } from "@/components/marketing/profile-lookup";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { cleanHandle, decode, isPlatform, PLATFORMS } from "@/lib/social";

type Props = { params: Promise<{ platform: string; handle: string }> };

async function read(params: Props["params"]) {
  const { platform, handle: raw } = await params;
  const handle = isPlatform(platform) && cleanHandle(platform, decode(raw));
  return handle ? { platform, handle } : null;
}

// Kept out of search engines: these pages are about people who didn't sign up, and each new one costs a lookup.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await read(params);
  return { title: found ? `@${found.handle} on ${PLATFORMS[found.platform].label}` : "Profile not found", robots: { index: false, follow: false } };
}

async function Report({ params }: Props) {
  const found = await read(params);
  if (!found) notFound();
  return <ProfileLookup {...found} base="/profile/" />;
}

export default function Page({ params }: Props) {
  return (
    <div className="wrap min-h-[70vh] py-8 lg:py-10">
      <ProfileSearch className="mb-10 max-w-2xl lg:mb-12 print:hidden" />
      <div className="@container"><Suspense fallback={<ProfileLoading />}><Report params={params} /></Suspense></div>
    </div>
  );
}
