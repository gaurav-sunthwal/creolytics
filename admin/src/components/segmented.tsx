"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/** A row of choices with a highlight that slides to the selected one. */
export function Segmented<T extends string>({ label, value, options, onChange, className }: {
  label: string; value: T; options: { value: T; label: React.ReactNode; name?: string }[]; onChange: (value: T) => void; className?: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-lg bg-muted p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={o.value === value} aria-label={o.name} title={o.name} onClick={() => onChange(o.value)}
          className={cn("focus-ring touch-target relative min-h-8 flex-1 rounded-md px-3 text-small font-medium whitespace-nowrap text-body transition-colors hover:text-foreground", o.value === value && "text-foreground")}
        >
          {o.value === value && <motion.span layoutId={id} className="absolute inset-0 rounded-md bg-card ring-1 ring-border" transition={{ type: "spring", duration: 0.35, bounce: 0.12 }} />}
          <span className="relative inline-flex items-center justify-center gap-1.5">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
