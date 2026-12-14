import { Avatar } from "@/components/avatar";
import { Rising } from "@/components/badges";
import { FollowerSplit, RateBenchmark } from "@/components/client/profile-drawer";
import { Gauge } from "@/components/gauge";
import { daysSinceCheck, sample, samples } from "@/components/marketing/samples";
import { Reveal } from "@/components/motion";
import { inr, maskName, num, pct } from "@/lib/format";
import { growthSeries } from "@/lib/instagram";
import { benchmark } from "@/lib/rates";
import { cn } from "@/lib/utils";

const creator = samples.filter((c) => c.isRising && c.qualityScore >= 80 && c.ratePerReel > 4000 && c.ratePerStory > 0).sort((a, b) => b.qualityScore - a.qualityScore)[0] ?? sample("cr_018");

// From lg up, each callout sits beside the row of the card it describes.
const rows = { left: ["lg:top-[26%]", "lg:top-[52%]"], right: ["lg:top-[6%]", "lg:top-[28%]", "lg:top-[66%]"] };

const left: [string, string][] = [
  ["Quality score", "One number from reach, engagement and audience health."],
  ["30-day growth", "Spot a creator while the rate is still low."],
];
const right: [string, string][] = [
  ["Last verified", "The date a person last confirmed this record."],
  ["Fake-follower %", "How many followers look bought or inactive."],
  ["Real rates", "What the creator quoted us, next to the category average."],
];

function Callouts({ items, side }: { items: typeof left; side: "left" | "right" }) {
  return (
    <ul className="space-y-8 lg:relative lg:h-full lg:space-y-0">
      {items.map(([title, text], i) => (
        <li key={title} className={cn("flex gap-4 lg:absolute lg:inset-x-0 lg:block", rows[side][i], side === "left" ? "lg:pr-12 lg:text-right" : "lg:pl-12")}>
          <span aria-hidden className={cn("absolute top-3 h-px w-9 bg-[#c9cdd8] max-lg:hidden", side === "left" ? "right-0" : "left-0")}><span className={cn("absolute -top-[3px] size-[7px] rounded-full bg-primary", side === "left" ? "right-0" : "left-0")} /></span>
          <div><h3 className="text-lg leading-snug">{title}</h3><p className="mt-1 text-body">{text}</p></div>
        </li>
      ))}
    </ul>
  );
}

export function ProfileAnatomy() {
  const points = growthSeries(creator).map((p) => p.followers);
  const [min, max] = [Math.min(...points), Math.max(...points)];
  const line = points.map((p, i) => `${(i / 29) * 200},${44 - ((p - min) / (max - min)) * 38}`).join(" ");
  const rate = benchmark(samples, creator);
  return (
    <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_minmax(0,460px)_1fr] lg:gap-0">
      <div className="max-lg:order-2"><Callouts items={left} side="left" /></div>
      <Reveal className="overflow-hidden rounded-2xl border bg-card shadow-[0_24px_64px_-24px_rgba(11,11,15,0.18)]">
        <div className="flex items-center gap-4 p-6">
          <Avatar name={creator.name} className="size-14 text-lg" />
          <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-[-0.03em]">{maskName(creator.name)} <Rising /></p><p className="text-small text-muted-foreground">{creator.category}, {creator.city}. Verified {daysSinceCheck(creator)} days ago</p></div>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-6 border-t p-6 sm:flex-nowrap">
          <Gauge value={creator.qualityScore} size={132} />
          <div className="w-full"><FollowerSplit fake={creator.fakeFollowerPct} /></div>
        </div>
        <div className="grid grid-cols-[1fr_auto] items-end gap-4 border-t p-6">
          <div><p className="text-xs text-muted-foreground">Followers, last 30 days</p><p className="mt-1 flex items-baseline gap-2"><span className="font-mono text-lg font-medium">{num(creator.followers)}</span><span className="font-mono text-small text-success">+{pct(creator.followerGrowth30d)}</span></p></div>
          <svg viewBox="0 0 200 48" className="h-12 w-40 sm:w-50" aria-hidden><polyline points={line} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>
        </div>
        <dl className="grid grid-cols-3 border-t px-6 py-5">
          {[["One reel", inr(creator.ratePerReel)], ["One story", inr(creator.ratePerStory)], ["Reel and story", inr(creator.ratePerReel + creator.ratePerStory)]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="mt-0.5 font-mono font-medium">{v}</dd></div>)}
        </dl>
        {rate && <div className="border-t px-1"><RateBenchmark rate={creator.ratePerReel} benchmark={rate} /></div>}
      </Reveal>
      <div className="max-lg:order-3"><Callouts items={right} side="right" /></div>
    </div>
  );
}
