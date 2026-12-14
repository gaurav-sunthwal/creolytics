import { site } from "@/config/site";
import { cn } from "@/lib/utils";

/** A search lens with a check inside: found and verified. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 text-lg font-semibold tracking-[-0.03em] whitespace-nowrap", className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="var(--primary)" />
        <g fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="14.5" cy="14.5" r="7.25" />
          <path d="m20 20 5 5M11.5 14.7l2.2 2.2 4-4.3" />
        </g>
      </svg>
      {site.name}
    </span>
  );
}
