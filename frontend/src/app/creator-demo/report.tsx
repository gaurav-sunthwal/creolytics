"use client";

import { Columns } from "@/components/charts";
import { costPerThousand, medianViews, type Sample } from "@/components/marketing/samples";
import { full, inr, num } from "@/lib/format";

export function DemoReport({ creator }: { creator: Sample }) {
  const median = medianViews(creator);
  const low = Math.min(...creator.reels);
  const high = Math.max(...creator.reels);
  return <section className="grid min-w-0 gap-7 @3xl:grid-cols-[1.5fr_1fr]">
    <div className="min-w-0">
      <h2 className="text-xl">Views on seven sample Reels</h2>
      <p className="my-3 text-sm text-body">Oldest to newest. The dashed line marks the median of {full(median)} views.</p>
      <Columns rows={creator.reels.map((value, i) => ({ label: String(i + 1), value }))} name="Views" format={num} line={median} />
    </div>
    <div className="min-w-0">
      <h2 className="text-xl">What one Reel could cost</h2>
      <p className="my-3 text-sm text-body">Using the sample rate of {inr(creator.price)}, the cost per 1,000 views depends on how the Reel performs.</p>
      <dl className="divide-y">
        {[[low, Math.round(creator.price * 1000 / low)], [median, costPerThousand(creator)], [high, Math.round(creator.price * 1000 / high)]].map(([views, price]) =>
          <div key={views} className="flex justify-between gap-4 py-3"><dt>{full(views)} views</dt><dd className="font-mono">{inr(price)}</dd></div>)}
      </dl>
      <p className="mt-2 text-sm text-body">These examples use fictional data. A paid post may perform differently.</p>
    </div>
  </section>;
}
