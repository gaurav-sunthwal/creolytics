import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProfileLoading, ProfileLookup } from "@/components/marketing/profile-lookup";
import type { ReportAction } from "@/components/marketing/profile-report";
import Link from "next/link";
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
  if (!profile) return <>
    <PageHeader title="Look up a profile">Check a public profile without using an unlock credit.</PageHeader>
    <section className="max-w-3xl rounded-2xl border bg-subtle p-4 sm:p-7">
      <h2 className="mb-3 text-base font-medium">Profile link or handle</h2>
      <ProfileSearch base={base} examples className="max-sm:[&_button[role=combobox]]:w-full" />
      <p className="mt-6 border-t pt-4 text-sm leading-relaxed text-body">Paste a link to detect the platform, or choose one for a handle. Public metrics vary by platform. For private insights and rates, <Link className="focus-ring font-medium text-primary underline" href="/app/discover">find the creator in Discover</Link>.</p>
    </section>
  </>;
  const [platform, raw, ...rest] = profile;
  const handle = raw && !rest.length && isPlatform(platform) && cleanHandle(platform, decode(raw));
  if (!handle || !isPlatform(platform)) notFound();
  return (
    <>
      <ProfileSearch key={platform} base={base} initial={platform} className="mb-5 max-w-2xl print:hidden" />
      <div className="@container rounded-2xl border bg-card p-4 sm:p-6 print:border-0 print:p-0">
        <Suspense key={`${platform}/${handle}`} fallback={<ProfileLoading />}><ProfileLookup platform={platform} handle={handle} base={base} action={action} /></Suspense>
      </div>
    </>
  );
}
