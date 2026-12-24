import type { Platform } from "@/lib/social";
import { cn } from "@/lib/utils";

const shapes: Record<Platform, React.ReactNode> = {
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>,
  youtube: <><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></>,
  x: <path d="M4 4l16 16M20 4 4 20" />,
  linkedin: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 11v6M8 7.5v.01M12 17v-6M12 14a3 3 0 0 1 6 0v3" /></>,
};

export const PlatformIcon = ({ platform, className }: { platform: Platform; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn("size-5 shrink-0", className)}>{shapes[platform]}</svg>
);

/** The four sites Look up reads, one icon a second. With motion off it stays on the first. */
export const PlatformsIcon = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("grid size-[18px] shrink-0", className)}>
    {(Object.keys(shapes) as Platform[]).map((p, i) => (
      // Starts 0.2s in, so the first icon is already showing.
      <span key={p} style={{ animationDelay: `${i - 4.2}s` }} className="col-start-1 row-start-1 opacity-0 first:opacity-100 motion-safe:animate-swap"><PlatformIcon platform={p} className="size-full" /></span>
    ))}
  </span>
);
