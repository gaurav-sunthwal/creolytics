import { Meter, Panel } from "@/components/page";
import { cn } from "@/lib/utils";
import type { Board } from "@/types/portal";

export function QuotaBoard({ board, platform }: { board: Board; platform: string }) {
  const label = board.platforms.find((p) => p.id === platform)?.label;
  return (
    <Panel title="What we need" note={`${label} creators in each category. Skip the full ones.`}>
      <ul className="grid gap-px border-t bg-border sm:grid-cols-2 lg:grid-cols-3">
        {board.categories.map((c) => {
          const full = c.added >= c.limit;
          return (
            <li key={c.name} className={cn("bg-card px-5 py-3.5", full && "bg-muted text-muted-foreground")}>
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{c.name}</span>
                <span className="font-mono text-small whitespace-nowrap">{full && <span className="mr-1.5 font-sans">Full</span>}{c.added}/{c.limit}</span>
              </div>
              <Meter label={c.name} value={c.added} max={c.limit} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
