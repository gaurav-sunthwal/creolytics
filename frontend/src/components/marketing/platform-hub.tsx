import Image from "next/image";
import mark from "@/assets/logo-mark.png";
import { brands, type Brand } from "@/components/marketing/brand-icons";
import { FlowPath, FlowScene } from "@/components/marketing/flow";

// Tile centres across the card, in viewBox units (0–100).
const platforms: [Brand, number][] = [["instagram", 17], ["youtube", 39], ["x", 61], ["linkedin", 83]];
const wire = (x: number) => `M${x} 26 C${x} 46, ${50 + (x - 50) * 0.18} 44, ${50 + (x - 50) * 0.1} 62`;

/** The four sites the look-up reads. A signal keeps running down each wire into the heron while the diagram is on screen. */
export function PlatformHub() {
  return (
    <FlowScene label="platforms" className="isolate aspect-square w-full overflow-hidden rounded-2xl border bg-card text-primary">
      <div aria-hidden className="grid-lines absolute inset-0 -z-10 mask-[radial-gradient(70%_70%_at_50%_50%,#000,transparent)]" />
      <svg aria-hidden viewBox="0 0 100 100" fill="none" className="absolute inset-0 size-full">
        {platforms.map(([b, x], i) => (
          <g key={b}>
            <path d={wire(x)} stroke="var(--sage)" strokeOpacity={0.6} strokeWidth={0.35} />
            <FlowPath d={wire(x)} width={0.9} length={0.2} duration={2.8} delay={-i * 0.7} />
          </g>
        ))}
      </svg>
      <ul className="absolute inset-x-0 top-[13%]">
        {platforms.map(([b, x]) => (
          <li key={b} className="absolute flex aspect-square w-[13%] -translate-x-1/2 items-center justify-center rounded-[22%] bg-secondary" style={{ left: `${x}%` }}>
            <svg viewBox="0 0 24 24" role="img" aria-label={brands[b].name} className="size-1/2 fill-primary"><path d={brands[b].path} /></svg>
          </li>
        ))}
      </ul>
      <div className="absolute top-[60%] left-1/2 flex aspect-square w-[27%] -translate-x-1/2 items-center justify-center rounded-full border bg-linen">
        <Image src={mark} alt="Creolytics" className="h-[58%] w-auto" />
      </div>
    </FlowScene>
  );
}
