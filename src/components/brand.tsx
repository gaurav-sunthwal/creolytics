import Image from "next/image";
import mark from "@/assets/logo-mark.png";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

/** The heron mark and the name. The heron nods when you point at it. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("group/logo flex items-center gap-2 text-lg font-semibold tracking-[-0.03em] whitespace-nowrap", className)}>
      <Image src={mark} alt="" priority className="h-8 w-auto shrink-0 origin-bottom group-hover/logo:animate-nod" />
      {site.name}
    </span>
  );
}
