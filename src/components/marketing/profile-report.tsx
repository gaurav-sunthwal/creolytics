import Link from "next/link";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { Chip } from "@/components/badges";
import { Bars } from "@/components/charts";
import { FollowerSplit } from "@/components/client/profile-drawer";
import { Gauge } from "@/components/gauge";
import { PlatformIcon } from "@/components/marketing/platform-icon";
import { GrowthChart, PostChart, PostGrid, ProfilePicture, SavePdf, SectionNav } from "@/components/marketing/profile-parts";
import { Button } from "@/components/ui/button";
import { count, num } from "@/lib/format";
import { growthSeries } from "@/lib/instagram";
import { PLATFORMS, summarise, type Platform, type SocialProfile } from "@/lib/social";
import { cn } from "@/lib/utils";

// The same invented numbers on every profile, so nobody mistakes them for this person's.
const example = {
  ages: [["13 to 17", 6], ["18 to 24", 38], ["25 to 34", 34], ["35 to 44", 14], ["45 and over", 8]],
  cities: [["Mumbai", 18], ["Delhi", 15], ["Bengaluru", 11], ["Pune", 7], ["Jaipur", 5]],
  interests: [["Food", 41], ["Travel", 33], ["Fashion", 27], ["Fitness", 19], ["Tech", 12]],
  gender: [["Women", 58], ["Men", 42]],
  growth: growthSeries({ handle: "example", followers: 52_400, followerGrowth30d: 4.8 }).map((p) => ({ label: p.day === 0 ? "Today" : `${p.day} days ago`, value: p.followers })),
} as const;
const rows = (list: readonly (readonly [string, number])[]) => list.map(([label, value]) => ({ label, value }));

const percent = (n: number) => (n < 0.01 ? "<0.01%" : `${n.toFixed(n < 1 ? 2 : 1)}%`);
const pace = (gap: number) => (gap <= 0.75 ? `About ${Math.round(1 / gap)} posts a day` : gap < 1.5 ? "About one post a day" : `One post every ${Math.round(gap)} days`);
/** The main button on a profile, or null when there is nothing to do with it. */
export type ReportAction = (platform: Platform, handle: string) => { label: string; href: string } | null;

function Part({ id, title, note, className, children }: { id: string; title: string; note?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("scroll-mt-32 border-t py-10 first:border-0 first:pt-0 @4xl:scroll-mt-24 @4xl:py-12", className)}>
      <h2 className="text-xl in-[.marketing]:text-[32px] in-[.marketing]:leading-tight">{title}</h2>
      {note && <p className="mt-1 max-w-2xl text-body">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function ExamplePart({ id, title, why, children }: { id: string; title: string; why: string; children: React.ReactNode }) {
  // Left out of the PDF, where the example label could get separated from the numbers.
  return (
    <Part id={id} title={title} className="print:hidden">
      <div className="rounded-xl bg-subtle p-4 sm:p-6">
        <p className="flex flex-wrap items-center gap-3"><Chip tone="warn">Example numbers</Chip><span className="text-body">{why}</span></p>
        <div className="mt-5">{children}</div>
      </div>
    </Part>
  );
}

const Panel = ({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) => <div className={cn("rounded-xl border bg-card", className)}><h3 className="p-5 text-base">{title}</h3>{children}</div>;

/** Sized by its container, because the app's sidebar leaves less room than the public page has. */
export function ProfileReport({ profile: p, base: home, action }: { profile: SocialProfile; base: string; action?: ReportAction }) {
  const main = action?.(p.platform, p.handle.toLowerCase());
  const site = PLATFORMS[p.platform];
  const s = summarise(p);
  const youtube = p.platform === "youtube";
  const base = `From ${count(s.counted, youtube ? "video" : "post")}`;
  // One or two old videos say nothing about a channel today.
  const thin = youtube && s.counted < 3;
  const viewsFrom = thin ? "Too few videos from the past year" : s.views === null ? "Not shown on this page" : `From ${count(s.viewed, youtube ? "video" : p.platform === "instagram" ? "reel" : "post")}${youtube ? " in the past year" : ""}`;
  const stats = [
    [site.followers, num(p.followers), p.following === null ? "" : `Follows ${num(p.following)}`],
    [youtube ? "Views per subscriber" : "Engagement rate", thin || s.rate === null ? "N/A" : percent(s.rate), youtube ? viewsFrom : s.rate === null ? "Not enough public numbers" : base],
    [p.platform === "instagram" ? "Average reel views" : "Average views", num(thin ? null : s.views), viewsFrom],
    [site.posts, num(p.posts), p.joined ? `Joined ${p.joined}` : ""],
  ];
  const glance = [
    ["Posts", s.kinds.length > 1 ? s.kinds.map((k) => count(k.count, k.kind === "Text" ? "text post" : k.kind.toLowerCase())).join(", ") : null, "What the recent posts are"],
    ["Pace", s.gap === null ? null : pace(s.gap), "From the dates on recent posts"],
    ["Gets the most likes", s.bestKind && (s.bestKind === "Text" ? "Text posts" : `${s.bestKind}s`), "Average likes by type of post"],
    ["Average likes", s.likes === null ? null : num(Math.round(s.likes)), base],
    ["Average comments", s.comments === null ? null : num(Math.round(s.comments)), base],
    ["Writes about", s.tags.length ? s.tags.slice(0, 4).map(([t]) => `#${t}`).join(" ") : null, "Hashtags on recent posts"],
  ].filter((g): g is [string, string, string] => !!g[1]);
  const others = (Object.keys(PLATFORMS) as Platform[]).filter((x) => x !== p.platform);

  return (
    <>
      <header className="flex flex-wrap items-start gap-x-7 gap-y-5">
        <ProfilePicture src={p.avatar} name={p.name} />
        <div className="min-w-0 flex-1 basis-72">
          <h1 className="flex items-center gap-2.5 text-2xl leading-tight in-[.marketing]:text-[clamp(2rem,1.5rem+2vw,3rem)] in-[.marketing]:leading-none"><span className="min-w-0 break-words">{p.name}</span>{p.verified && <BadgeCheck className="size-7 shrink-0 fill-primary text-white" role="img" aria-label={`Verified on ${site.label}`} />}</h1>
          <p className="mt-2 text-muted-foreground">@{p.handle}{p.location && `, ${p.location}`}</p>
          {p.bio && <p className="mt-3 line-clamp-4 max-w-2xl whitespace-pre-line">{p.bio}</p>}
          {p.links.length > 0 && <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-small">{p.links.map((l) => <li key={l.url} className="max-w-64 truncate"><a href={l.url} target="_blank" rel="noreferrer nofollow ugc" className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">{l.label}</a></li>)}</ul>}
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button asChild variant="outline"><a href={site.url + p.handle} target="_blank" rel="noreferrer"><ExternalLink /> Open on {site.label}</a></Button>
          <SavePdf />
          {main && <Button asChild><Link href={main.href}>{main.label}</Link></Button>}
        </div>
      </header>

      <nav aria-label="Other accounts" className="no-scrollbar mt-8 flex gap-7 overflow-x-auto border-b *:flex *:h-12 *:shrink-0 *:items-center *:gap-2 *:whitespace-nowrap print:hidden">
        <span aria-current="page" className="border-b-2 border-primary font-medium text-primary"><PlatformIcon platform={p.platform} /> @{p.handle}</span>
        {others.map((x) => {
          const linked = p.linked.find((l) => l.platform === x);
          // Without a link from their own page, the same handle may belong to someone else, so it is worded as a search.
          return <Link key={x} prefetch={false} href={`${home}/${x}/${encodeURIComponent(linked?.handle ?? p.handle)}`} className="focus-ring rounded text-body hover:text-foreground"><PlatformIcon platform={x} /> {linked ? `@${linked.handle}` : `Look for @${p.handle} on ${PLATFORMS[x].label}`}</Link>;
        })}
      </nav>

      <div className="mt-6 grid gap-x-12 gap-y-8 *:min-w-0 @4xl:mt-10 @4xl:grid-cols-[190px_1fr] print:block">
        <SectionNav items={SECTIONS} />
        <div>
          <Part id="overview" title="Overview">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border @4xl:grid-cols-4">
              {stats.map(([label, value, note]) => <div key={label} className="bg-card p-5"><dt className="text-small text-body">{label}</dt><dd><span className="block text-[28px] leading-tight font-semibold tracking-[-0.03em] in-[.marketing]:display in-[.marketing]:text-[clamp(1.75rem,1.2rem+2vw,2.75rem)]">{value}</span><span className="text-small text-muted-foreground">{note}</span></dd></div>)}
            </dl>
            {glance.length > 0 && <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 @4xl:grid-cols-3">{glance.map(([label, value, note]) => <div key={label}><dt className="text-small text-muted-foreground">{label}</dt><dd><span className="block text-lg leading-snug font-medium break-words">{value}</span><span className="text-small text-muted-foreground">{note}</span></dd></div>)}</dl>}
          </Part>

          <Part id="engagement" title="Engagement" note={youtube ? "The channel page shows views, but not likes or comments." : `${p.platform === "x" ? "Likes, replies and reposts" : "Likes and comments"} on an average post, divided by followers. Pinned and shared posts are left out of the average.`}>
            <PostChart posts={p.recent} />
          </Part>

          <Part id="posts" title="Content" note={youtube ? "Videos featured on the channel page, newest first. These may not be the latest uploads." : undefined}>
            {p.recent.length ? <PostGrid posts={p.recent} platform={p.platform} /> : <p className="text-body">No public posts on this page.</p>}
          </Part>

          <Part id="brands" title="Brands and people" note="Accounts named in recent posts. A mention can be a friend, a credit or a paid post.">
            {s.mentions.length ? <ul className="flex flex-wrap gap-x-6 gap-y-2 text-lg">{s.mentions.slice(0, 18).map(([m, n]) => <li key={m} className="font-medium">@{m}{n > 1 && <span className="ml-1.5 text-small font-normal text-muted-foreground">{n} posts</span>}</li>)}</ul> : <p className="text-body">Nobody is named in the posts we could read.</p>}
          </Part>

          <ExamplePart id="audience" title="Audience" why={`This is how the section will look. ${site.label} shows age, gender and city only to @${p.handle}.`}>
            <div className="grid gap-4 *:min-w-0 @2xl:grid-cols-2">
              <Panel title="Age, % of followers"><Bars name="Age" rows={rows(example.ages)} /></Panel>
              <Panel title="Top cities, % of followers"><Bars name="City" rows={rows(example.cities)} /></Panel>
              <Panel title="Interests, % of followers"><Bars name="Interest" rows={rows(example.interests)} /></Panel>
              <Panel title="Gender, % of followers"><Bars name="Gender" rows={rows(example.gender)} /></Panel>
              <div className="flex flex-wrap items-center gap-6 rounded-xl border bg-card p-5 @2xl:col-span-2"><Gauge value={84} /><div className="min-w-0 flex-1 basis-60"><FollowerSplit fake={7.4} /></div></div>
            </div>
          </ExamplePart>

          <ExamplePart id="growth" title="Growth" why={`This is how the section will look. ${site.label} doesn't publish past follower counts.`}>
            <Panel title="Followers, last 30 days"><GrowthChart rows={example.growth} /></Panel>
          </ExamplePart>

          {home === "/profile" && (
            <div className="flex flex-wrap items-center justify-between gap-6 rounded-xl bg-dark p-7 text-white sm:p-9 print:hidden">
              <div><h2 className="text-[32px] leading-tight">Need a price and a phone number?</h2><p className="mt-1.5 max-w-lg text-white/70">Those aren&apos;t public. Search the creators our team has already asked.</p></div>
              <Button asChild size="lg"><Link href="/signup">Start free trial</Link></Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const SECTIONS = [
  { id: "overview", label: "Overview" }, { id: "engagement", label: "Engagement" }, { id: "posts", label: "Content" }, { id: "brands", label: "Brands and people" },
  { id: "audience", label: "Audience", example: true }, { id: "growth", label: "Growth", example: true },
];
