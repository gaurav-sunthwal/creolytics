"use client";

import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

/** Deters casual copying and makes screenshots traceable. Real protection has to happen on the server. */
export function Protected({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  const block = (what: string) => (e: React.SyntheticEvent) => {
    e.preventDefault();
    toast.warning(`${what} is turned off for licensed data`, { id: "protected" });
  };
  return (
    <div className={cn("relative select-none print:hidden", className)} onContextMenu={block("Right-click")} onCopy={block("Copying")} onDragStart={(e) => e.preventDefault()} data-testid="protected">
      {children}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-10" style={{ backgroundImage: watermark(label, "#0b0b0f", 0.06) }} />
    </div>
  );
}
