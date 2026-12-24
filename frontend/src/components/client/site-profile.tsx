"use client";

import { useQuery } from "@tanstack/react-query";
import { CircleAlert, ExternalLink } from "lucide-react";
import { CreatorProfile } from "@/components/client/creator-page";
import { CreatorSheet } from "@/components/client/creator-sheet";
import { RequestCreator } from "@/components/client/request-creator";
import { PostChart, PostGrid, ProfilePicture } from "@/components/marketing/profile-parts";
import { Empty, TableSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { readOnSite } from "@/lib/api";
import { num, pct } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import { PLATFORMS, summarise, type Account, type SocialProfile } from "@/lib/social";

const DAY = 86_400_000;
/** LinkedIn has no public API, so its members are read one at a time, when opened. */
export const liveQuery = ({ platform, handle }: Pick<Account, "platform" | "handle">) => ({
  queryKey: ["live", platform, handle], queryFn: () => creatorService.live(platform, handle), enabled: platform !== "linkedin", staleTime: DAY, retry: false,
});

/** The side panel for someone found on a site. The same view as our own creators, or their public page when the site's API doesn't cover them. */
export function SiteDrawer({ account: a, onClose }: { account: Account; onClose: () => void }) {
  const live = useQuery(liveQuery(a));
  const page = useQuery({ queryKey: ["site-page", a.platform, a.handle], queryFn: () => readOnSite(a.platform, a.handle), enabled: a.platform === "linkedin" || live.isError, staleTime: DAY, retry: 1, retryDelay: 3000 });
  const { label, url } = PLATFORMS[a.platform];
  const visit = <Button asChild variant="outline"><a href={url + encodeURIComponent(a.handle)} target="_blank" rel="noreferrer"><ExternalLink /> Open on {label}</a></Button>;

  let body = <div role="status" aria-label="Loading"><TableSkeleton rows={6} /></div>;
  if (live.data) {
    const { creator, page: posts, ...insight } = live.data;
    body = <CreatorProfile live creator={creator} page={posts} mediaKit={null} insight={insight} actions={visit} unlock={<RequestCreator platform={a.platform} handle={a.handle} />} />;
  } else if (page.data?.ok) body = <PublicPage p={page.data.profile} visit={visit} />;
  else if (page.data) body = <Empty icon={CircleAlert} title={page.data.reason === "private" ? "This account is private" : "This account no longer exists"} action={visit} />;
  else if (page.error) body = <Empty icon={CircleAlert} title="We couldn't read this profile" action={<span className="flex flex-wrap justify-center gap-2"><Button loading={page.isFetching} onClick={() => page.refetch()}>Try again</Button>{visit}</span>}>{page.error.message}</Empty>;
  return <CreatorSheet name={a.name} onClose={onClose}>{body}</CreatorSheet>;
}

function PublicPage({ p, visit }: { p: SocialProfile; visit: React.ReactNode }) {
  const s = summarise(p);
  const round = (n: number | null) => (n === null ? null : num(Math.round(n)));
  const stats = ([
    [PLATFORMS[p.platform].followers, p.followers && num(p.followers)], ["Engagement", s.rate === null ? null : pct(s.rate)], ["Average likes", round(s.likes)], ["Average comments", round(s.comments)],
  ] as const).filter(([, v]) => v);
  return (
    <article className="space-y-8 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-start gap-5 sm:gap-6">
        <ProfilePicture src={p.avatar} name={p.name} />
        <div className="min-w-0 flex-1 basis-64">
          <h1 className="text-2xl">{p.name}</h1>
          <p className="mt-2 text-sm text-body">{[`@${p.handle}`, p.location].filter(Boolean).join(" / ")}</p>
          {p.bio && <p className="mt-3 line-clamp-6 max-w-2xl whitespace-pre-line">{p.bio}</p>}
        </div>
        {visit}
      </header>
      {stats.length > 0 && <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border @2xl:grid-cols-4">{stats.map(([k, v]) => <div key={k} className="bg-card p-5"><dt className="text-small text-body">{k}</dt><dd className="mt-1 font-mono text-xl">{v}</dd></div>)}</dl>}
      {p.recent.length > 0 && <>
        <section><h2 className="mb-4 text-lg">Engagement</h2><PostChart posts={p.recent} /></section>
        <section><h2 className="mb-4 text-lg">Recent posts</h2><PostGrid posts={p.recent} platform={p.platform} /></section>
      </>}
    </article>
  );
}
