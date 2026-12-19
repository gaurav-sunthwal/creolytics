"use client";

import Image from "next/image";
import { useState } from "react";
import mark from "@/assets/logo-mark.png";
import { brands } from "@/components/marketing/brand-icons";
import { cn } from "@/lib/utils";
import { FlowPath, FlowScene } from "./flow";
import { ProfileSearch } from "./profile-search";
import styles from "./platform-hub.module.css";

const platforms = ["instagram", "youtube", "x", "linkedin"] as const;
type Platform = typeof platforms[number];
const routes = platforms.map((id, i) => {
  const x = 14 + i * 24;
  return { id, x, d: `M${x} 25 C${x} 46, ${50 + (x - 50) * .18} 44, ${50 + (x - 50) * .1} 60` };
});

function PlatformHub({ platform, select }: { platform: Platform; select: (id: Platform) => void }) {
  return (
    <FlowScene label="social media" className={cn(styles.hub, "aspect-square w-full max-w-[500px] justify-self-center overflow-hidden rounded-[28px] bg-deep")}>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_50%_at_0%_0%,color-mix(in_srgb,var(--sage)_55%,transparent),transparent_70%),radial-gradient(55%_45%_at_100%_100%,color-mix(in_srgb,var(--moss)_80%,transparent),transparent_70%),radial-gradient(40%_35%_at_100%_0%,color-mix(in_srgb,var(--linen)_18%,transparent),transparent_70%)]" />
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 size-full">
        {routes.map(({ id, d }, i) => (
          <g key={id}>
            <path d={d} fill="none" stroke="white" strokeOpacity={platform === id ? .55 : .3} strokeWidth="1" vectorEffect="non-scaling-stroke" />
            <FlowPath d={d} width={.6} delay={i * .45} className="text-linen" />
          </g>
        ))}
        <FlowPath key={platform} d={routes.find(r => r.id === platform)!.d} width={.85} duration={.8} cycles={1} className="text-[#d3f2bf]" />
      </svg>

      <div role="group" aria-label="Choose a platform" className="absolute inset-x-0 top-[11%]">
        {routes.map(({ id, x }, i) => (
          <button type="button" key={id} aria-label={brands[id].name} aria-pressed={id === platform} onClick={() => select(id)}
            className={styles.tile} style={{ left: `${x}%`, animationDelay: `${i * .12}s` }}>
            <svg viewBox="0 0 24 24" aria-hidden className="size-1/2 fill-current"><path d={brands[id].path} /></svg>
          </button>
        ))}
      </div>

      <div className={styles.receiver}>
        <span key={platform} aria-hidden />
        <Image src={mark} alt="Creolytics" className="h-[58%] w-auto" />
      </div>
    </FlowScene>
  );
}

/** The diagram and selector use the same platform. Picking a tile never runs a lookup. */
export function PlatformLookup({ base }: { base?: string }) {
  const [platform, setPlatform] = useState<Platform>("instagram");
  const search = <ProfileSearch className="max-[365px]:[&_button[role=combobox]]:w-full" base={base} selection={{ value: platform, onChange: setPlatform }} examples />;
  const hub = <PlatformHub platform={platform} select={setPlatform} />;
  if (base) {
    return (
      <div className="@container">
        <div className="grid items-center gap-8 @4xl:grid-cols-[1.6fr_1fr]">
          <div className="max-w-2xl">{search}</div>
          <div className="w-full max-w-96 justify-self-center">{hub}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="grid items-center gap-9 lg:grid-cols-[.92fr_1.08fr] lg:gap-16">
      {hub}
      <div className="mx-auto w-full max-w-2xl">
        <h2 id="platforms" className="reveal">Your creators post <em>everywhere</em></h2>
        <p className="mt-5 mb-7 max-w-xl text-lead text-body">Check public metrics and recent posts on Instagram, YouTube or X for free. You can also open a creator’s LinkedIn profile directly.</p>
        {search}
      </div>
    </div>
  );
}
