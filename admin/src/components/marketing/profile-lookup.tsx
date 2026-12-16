import { ProfileReport, type ReportAction } from "@/components/marketing/profile-report";
import { Skeleton } from "@/components/ui/skeleton";
import { lookupProfile } from "@/lib/context-dev";
import { PLATFORMS, type Platform } from "@/lib/social";

const Message = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="py-12 @4xl:py-20"><h1 className="max-w-2xl text-title in-[.marketing]:text-h2">{title}</h1><p className="mt-3 max-w-lg text-body in-[.marketing]:text-lead">{children}</p></div>;

/** Fetches one profile and shows it, or says why it can't. `base` is the look-up page this sits on. */
export async function ProfileLookup({ platform, handle, base, action }: { platform: Platform; handle: string; base: string; action?: ReportAction }) {
  const site = PLATFORMS[platform].label;
  const result = await lookupProfile(platform, handle).catch((error) => {
    console.error("Profile lookup failed:", error);
    return null;
  });
  if (!result) return <Message title={`We couldn't read @${handle} on ${site}`}>The site may be busy. Wait a minute, then reload this page.</Message>;
  if (!result.ok) return result.reason === "private" ? <Message title={`@${handle} is a private account`}>Only approved followers can see its posts and numbers.</Message> : <Message title={`No ${site} account is called @${handle}`}>Check the spelling, or paste the profile link in the box above.</Message>;
  return <div className="animate-page-in"><ProfileReport profile={result.profile} readAt={result.readAt} base={base} action={action} /></div>;
}

export function ProfileLoading() {
  return (
    <div role="status">
      <p className="mb-8 text-body">Reading the public page. This can take up to 10 seconds.</p>
      <div className="flex gap-7"><Skeleton className="size-20 shrink-0 rounded-full sm:size-28" /><div className="flex-1 space-y-3"><Skeleton className="h-10 w-full max-w-80" /><Skeleton className="h-5 w-40" /><Skeleton className="h-5 w-full max-w-xl" /></div></div>
      <div className="mt-16 grid grid-cols-2 gap-4 @4xl:ml-[238px] @4xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      <Skeleton className="mt-8 h-72 rounded-xl @4xl:ml-[238px]" />
    </div>
  );
}
