import Image from "next/image";
import mark from "@/assets/logo-mark.png";
import { brands, type Brand } from "@/components/marketing/brand-icons";

const platforms: Brand[] = ["instagram", "youtube", "x"];
// Tile centres across the card, in viewBox units (0–100).
const xs = [19, 50, 81];

/** Three platforms wired into the heron, with a pulse running down each wire on a loop. */
export function PlatformHub() {
  return (
    <div className="relative aspect-square w-full max-w-[500px] justify-self-center max-lg:row-start-2 overflow-hidden rounded-[28px] bg-deep">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_50%_at_0%_0%,color-mix(in_srgb,var(--sage)_55%,transparent),transparent_70%),radial-gradient(55%_45%_at_100%_100%,color-mix(in_srgb,var(--moss)_80%,transparent),transparent_70%),radial-gradient(40%_35%_at_100%_0%,color-mix(in_srgb,var(--linen)_18%,transparent),transparent_70%)]" />

      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {xs.map((x, i) => {
          const d = `M${x} 25 C${x} 46, ${50 + (x - 50) * 0.18} 44, ${50 + (x - 50) * 0.1} 60`;
          return (
            <g key={x}>
              <path d={d} fill="none" stroke="rgb(255 255 255 / 0.3)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d={d} pathLength={1} fill="none" stroke="var(--linen)" strokeWidth="0.6" strokeLinecap="round" strokeDasharray="0.14 1" className="animate-flow motion-reduce:hidden" style={{ animationDelay: `${i * 0.45}s` }} />
            </g>
          );
        })}
      </svg>

      <ul className="absolute inset-x-0 top-[11%]">
        {platforms.map((b, i) => (
          <li key={b} className="absolute aspect-square w-[17%] -translate-x-1/2" style={{ left: `${xs[i]}%` }}>
            <span className="flex size-full items-center justify-center rounded-[22%] border border-white/20 bg-white/12 shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] backdrop-blur-sm">
              <svg viewBox="0 0 24 24" role="img" aria-label={brands[b].name} className="size-1/2 fill-white"><path d={brands[b].path} /></svg>
            </span>
          </li>
        ))}
      </ul>

      <div className="absolute top-[57%] left-1/2 flex aspect-square w-[26%] -translate-x-1/2 items-center justify-center rounded-full bg-linen shadow-[0_0_0_14px_rgb(255_255_255/0.05),0_0_0_32px_rgb(255_255_255/0.03),0_24px_60px_-10px_rgb(0_0_0/0.5)]">
        <Image src={mark} alt="Creolytics" className="h-[58%] w-auto" />
      </div>
    </div>
  );
}
