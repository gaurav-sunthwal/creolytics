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
