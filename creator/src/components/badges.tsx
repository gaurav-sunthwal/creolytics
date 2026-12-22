import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  good: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  bad: "bg-destructive-soft text-destructive",
  accent: "bg-secondary text-primary",
  grey: "bg-muted text-body",
};
export type Tone = keyof typeof tones;

export function Chip({ tone = "grey", icon: Icon, className, children }: { tone?: Tone; icon?: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-none font-medium whitespace-nowrap", tones[tone], className)}>
      {Icon && <Icon className="size-3.5" />} {children}
    </span>
  );
}

export const qualityTone = (score: number): Tone => (score >= 80 ? "good" : score >= 60 ? "warn" : "bad");
export const qualityWord = (score: number) => (score >= 80 ? "High quality" : score >= 60 ? "Average quality" : "Low quality");

const glyphs = {
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></>,
  youtube: <><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></>,
};
const names = { instagram: "Instagram", youtube: "YouTube" };

/** A channel named in words beside its icon, so two channels with the same handle stay apart. */
export function Channel({ platform, handle, className }: { platform: "instagram" | "youtube"; handle?: string; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-small text-body", className)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4 shrink-0">{glyphs[platform]}</svg>
      <span className="truncate">{names[platform]}{handle && <span className="text-muted-foreground"> · @{handle.replace(/^@/, "")}</span>}</span>
    </span>
  );
}
