import { Ban, CalendarCheck, Check, Clock, Eye, FilePen, PencilLine, TrendingUp, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CreatorStatus, RequestStatus } from "@/types";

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

const statuses: Record<CreatorStatus | RequestStatus, [label: string, tone: Tone, icon: LucideIcon]> = {
  draft: ["Draft", "grey", FilePen],
  pending: ["Submitted", "warn", Clock],
  review: ["In review", "warn", Eye],
  changes: ["Needs changes", "accent", PencilLine],
  approved: ["Approved", "good", Check],
  live: ["Live", "good", Check],
  rejected: ["Rejected", "bad", X],
  inactive: ["Archived", "grey", Ban],
};

export function StatusChip({ status }: { status: CreatorStatus | RequestStatus }) {
  const [label, tone, icon] = statuses[status];
  return <Chip tone={tone} icon={icon}>{label}</Chip>;
}

export const qualityTone = (score: number): Tone => (score >= 80 ? "good" : score >= 60 ? "warn" : "bad");
export const qualityWord = (score: number) => (score >= 80 ? "High quality" : score >= 60 ? "Average quality" : "Low quality");

export function QualityBadge({ score }: { score: number | null }) {
  if (score === null) return <span className={cn("inline-block rounded-full px-2.5 py-1 text-xs leading-none whitespace-nowrap", tones.grey)}>Not scored</span>;
  return <span aria-label={`Quality ${score} out of 100, ${qualityWord(score).toLowerCase()}`} className={cn("inline-block rounded-full px-2.5 py-1 font-mono text-xs leading-none whitespace-nowrap", tones[qualityTone(score)])}>{score} / 100</span>;
}

export function LastVerified({ at, className }: { at: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-small whitespace-nowrap text-muted-foreground", className)}>
      <CalendarCheck className="size-4" strokeWidth={1.75} /> Verified {ago(at).toLowerCase()}
    </span>
  );
}

export const Rising = ({ compact }: { compact?: boolean }) =>
  compact ? <TrendingUp className="size-4 shrink-0 text-primary" role="img" aria-label="Rising" /> : <Chip tone="accent" icon={TrendingUp}>Rising</Chip>;
export const Flag = ({ unlocks }: { unlocks: number }) => <Chip tone="bad" icon={TriangleAlert}>Suspicious: {unlocks} unlocks in 1 hour</Chip>;
