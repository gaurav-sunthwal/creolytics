import { pct } from "@/lib/format";
import { cn } from "@/lib/utils";

export function FollowerSplit({ fake }: { fake: number }) {
  const inactive = +(fake * 0.35).toFixed(1);
  const parts = [["Real", 100 - fake, "bg-primary"], ["Suspicious", +(fake - inactive).toFixed(1), "bg-[#d4382a]"], ["Inactive", inactive, "bg-[#a4a8b3]"]] as const;
  return (
    <div>
      <p className="text-small font-medium">{pct(fake)} of followers look fake or inactive</p>
      <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>{parts.map(([k, v, color]) => <span key={k} className={color} style={{ width: `${v}%` }} />)}</div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {parts.map(([k, v, color]) => <li key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", color)} /> {k} <span className="font-mono text-foreground">{pct(v)}</span></li>)}
      </ul>
    </div>
  );
}

