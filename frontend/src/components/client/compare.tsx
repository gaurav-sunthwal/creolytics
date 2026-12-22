"use client";

import { AudienceChip, QualityBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { inr, isEstimate, num, pct, typicalViews } from "@/lib/format";
import { bestIndex } from "@/lib/compare";
import { toCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";
import type { ClientCreator } from "@/types";

type Row = { label: string; show: (c: ClientCreator) => React.ReactNode; value?: (c: ClientCreator) => number | null; best?: "high" | "low"; note?: string };

const price = (c: ClientCreator) => (c.unlocked && c.ratePerReel ? c.ratePerReel : null);
const perThousand = (c: ClientCreator) => (price(c) && c.medianViews ? (price(c)! * 1000) / c.medianViews : null);

const ROWS: Row[] = [
  { label: "Followers", show: (c) => num(c.followers), value: (c) => c.followers, best: "high" },
  { label: "Median views", show: typicalViews, value: (c) => c.medianViews ?? null, best: "high" },
  { label: "Usual view range", show: (c) => (c.viewRange ? `${num(c.viewRange[0])} to ${num(c.viewRange[1])}` : "—") },
  { label: "Paid against normal views", show: (c) => (c.adViews != null && c.normalViews ? `${Math.round((c.adViews / c.normalViews) * 100)}%` : "—"), value: (c) => (c.adViews != null && c.normalViews ? c.adViews / c.normalViews : null), best: "high", note: "After an unlock" },
  { label: "Engagement", show: (c) => pct(c.engagementRate), value: (c) => c.engagementRate, best: "high" },
  { label: "30-day growth", show: (c) => (c.followerGrowth30d == null ? "—" : pct(c.followerGrowth30d)), value: (c) => c.followerGrowth30d, best: "high", note: "After an unlock" },
  { label: "Score", show: (c) => <QualityBadge score={c.qualityScore} />, value: (c) => c.qualityScore, best: "high" },
  { label: "Warning signs", show: (c) => (c.audience ? <AudienceChip audience={c.audience} short /> : "Not checked") },
  { label: "Rate per video", show: (c) => (price(c) ? `${inr(price(c)!)}${isEstimate(c) ? " est." : ""}` : "—"), value: price, best: "low", note: "After an unlock" },
  { label: "Cost per 1,000 views", show: (c) => (perThousand(c) == null ? "—" : inr(perThousand(c)!)), value: perThousand, best: "low" },
  { label: "City", show: (c) => c.city || "—" },
  { label: "Languages", show: (c) => c.languages?.join(", ") || "—" },
];


/** A cell's words, for the CSV copy. */
const text = (n: React.ReactNode): string => (typeof n === "string" || typeof n === "number" ? String(n) : n && typeof n === "object" && "props" in n ? (n.props as { audience?: string; score?: number | null }).audience ?? String((n.props as { score?: number | null }).score ?? "") : "");

/** Two to five creators side by side. Free: it only shows what this client can already see. */
export function CompareDialog({ creators, onClose }: { creators: ClientCreator[]; onClose: () => void }) {
  const estimates = creators.map((c) => isEstimate(c));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Compare {creators.length} creators</DialogTitle>
          <DialogDescription>The best value in a row is marked only when every creator has one of the same kind. Rates and growth show after an unlock.</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 bg-card p-2 text-left font-medium text-muted-foreground"><span className="sr-only">Measure</span></th>
                {creators.map((c) => <th key={c.id} scope="col" className="p-2 text-left align-bottom font-medium"><span className="block">{c.name}</span><span className="block text-xs font-normal text-muted-foreground">{c.category}</span></th>)}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => {
                const mark = r.value && r.best ? bestIndex(creators.map(r.value), r.best, r.label.startsWith("Rate") || r.label.startsWith("Cost") ? estimates.every((e) => e === estimates[0]) : true) : null;
                return (
                  <tr key={r.label} className="border-t">
                    <th scope="row" className="sticky left-0 bg-card p-2 text-left font-normal text-muted-foreground">{r.label}</th>
                    {creators.map((c, i) => <td key={c.id} className={cn("p-2 font-mono", i === mark && "font-semibold text-primary")}>{r.show(c)}{i === mark && <span className="sr-only"> (best)</span>}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(toCsv([["", ...creators.map((c) => c.name)], ...ROWS.map((r) => [r.label, ...creators.map((c) => text(r.show(c)))])])).catch(() => undefined)}>Copy as CSV</Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>Save as PDF</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
