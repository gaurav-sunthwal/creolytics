import { Button } from "@/components/ui/button";

export function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <div className="flex items-center justify-center gap-4 border-t p-3 text-small text-muted-foreground">
      Showing {shown} of {total} <Button variant="outline" size="sm" onClick={onMore}>Show more</Button>
    </div>
  );
}
