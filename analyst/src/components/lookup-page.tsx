import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProfileLoading, ProfileLookup } from "@/components/marketing/profile-lookup";
import type { ReportAction } from "@/components/marketing/profile-report";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { PageHeader } from "@/components/page";
import { cleanHandle, decode, isPlatform } from "@/lib/social";

type Props = { base: string; action?: ReportAction; params: Promise<{ profile?: string[] }> };

/** The profile look-up inside the signed-in apps. The address is `<base>` or `<base>/<site>/<handle>`. */
export function LookupPage(props: Props) {
  return <Suspense fallback={<div className="@container"><ProfileLoading /></div>}><Content {...props} /></Suspense>;
}

async function Content({ base, action, params }: Props) {
  const { profile } = await params;
  if (!profile) return <div className="max-w-2xl"><PageHeader title="Look up a profile">See the public numbers of anyone on Instagram, YouTube or X, even if they aren&apos;t in the database.</PageHeader><ProfileSearch base={base} examples /></div>;
  const [platform, raw, ...rest] = profile;
  const handle = raw && !rest.length && isPlatform(platform) && cleanHandle(platform, decode(raw));
  if (!handle || !isPlatform(platform)) notFound();
  return (
    <>
      <ProfileSearch base={base} initial={platform} className="mb-5 max-w-2xl print:hidden" />
      <div className="@container rounded-2xl border bg-card p-4 sm:p-6 print:border-0 print:p-0">
        <Suspense key={`${platform}/${handle}`} fallback={<ProfileLoading />}><ProfileLookup platform={platform} handle={handle} base={base} action={action} /></Suspense>
      </div>
    </>
  );
}
