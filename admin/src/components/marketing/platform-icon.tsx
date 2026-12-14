import type { Platform } from "@/lib/social";
import { cn } from "@/lib/utils";

const shapes: Record<Platform, React.ReactNode> = {
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>,
  youtube: <><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></>,
  x: <path d="M4 4l16 16M20 4 4 20" />,
};

export const PlatformIcon = ({ platform, className }: { platform: Platform; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={cn("size-5 shrink-0", className)}>{shapes[platform]}</svg>
);
