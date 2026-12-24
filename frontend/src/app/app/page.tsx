import { Suspense } from "react";
import type { Metadata } from "next";
import { ClientDashboard } from "@/components/client/dashboard";
import { RequestCreator } from "@/components/client/request-creator";
import { ProfileLoading, ProfileLookup } from "@/components/marketing/profile-lookup";
import { PageSkeleton } from "@/components/page";
import { cleanHandle, isPlatform } from "@/lib/social";

export const metadata: Metadata = { title: "Dashboard" };
// The role check runs in the browser, so there is no server UI to validate.
export const instant = false;

export default function Page({ searchParams }: PageProps<"/app">) {
  return <Suspense fallback={<PageSkeleton />}><ClientDashboard result={<Suspense fallback={<ProfileLoading />}><Result searchParams={searchParams} /></Suspense>} /></Suspense>;
}

/** The profile being looked up, from `?profile=<site>/<handle>`. */
async function Result({ searchParams }: Pick<PageProps<"/app">, "searchParams">) {
  const { profile } = await searchParams;
  if (typeof profile !== "string") return null;
  const [platform, raw = "", ...rest] = profile.split("/");
  const handle = !rest.length && isPlatform(platform) && cleanHandle(platform, raw);
  if (!handle || !isPlatform(platform)) return <p className="py-6 text-body">This look-up link isn&apos;t complete. Type the handle in the box above.</p>;
  return (
    <Suspense key={profile} fallback={<ProfileLoading />}>
      <ProfileLookup platform={platform} handle={handle} base="/app?profile=" action={(site, name) => <RequestCreator platform={site} handle={name} />} />
    </Suspense>
  );
}
