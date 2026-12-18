"use client";

import { toast } from "sonner";
import { useMe } from "@/components/app-provider";
import { cn } from "@/lib/utils";
import { watermark } from "@/lib/watermark";

/** Deters casual copying, and names the signed-in person so a screenshot can be traced. Real protection has to happen on the server. */
export function Protected({ className, children }: { className?: string; children: React.ReactNode }) {
  const me = useMe();
  const label = me && [me.name || me.client?.company, me.phone || me.email, me.uid].filter(Boolean).join("\n");
  const block = (what: string) => (e: React.SyntheticEvent) => {
    e.preventDefault();
    toast.warning(`${what} is turned off for licensed data`, { id: "protected" });
  };
  return (
    <div className={cn("relative select-none print:hidden", className)} onContextMenu={block("Right-click")} onCopy={block("Copying")} onDragStart={(e) => e.preventDefault()} data-testid="protected">
      {children}
      {label && <div aria-hidden data-testid="watermark" className="pointer-events-none absolute inset-0 z-10" style={{ backgroundImage: watermark(label, "#0b0b0f", 0.06) }} />}
    </div>
  );
}
