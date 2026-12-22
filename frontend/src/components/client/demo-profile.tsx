"use client";

import { useExampleCredit } from "@/hooks/use-example-credit";
import { useQuery } from "@tanstack/react-query";
import { DemoReport } from "@/app/creator-demo/report";
import { Columns } from "@/components/charts";
import { CreatorSheet } from "@/components/client/creator-sheet";
import { MediaKit } from "@/components/client/media-kit";
import { medianViews, type Sample } from "@/components/marketing/samples";
import { Button } from "@/components/ui/button";
import { demoQuery } from "@/lib/discover-demo";
import { num } from "@/lib/format";
import { profileKit } from "@/lib/media-kit";

export function DemoProfile({ creator, actions }: { creator?: Sample; actions?: React.ReactNode }) {
  const { data } = useQuery(demoQuery);
  const sample = creator ?? data.person;
  const { unlocked, spend } = useExampleCredit(sample.id);
  const jai = sample.id === data.person.id;
  const person = jai ? data.person : {
    ...sample, languages: [], handle: "", engagementRate: sample.engagement,
    medianViews: medianViews(sample), avatar: `/portraits/${sample.id}.webp`,
  };
  const kit = unlocked && jai ? data.kit : profileKit({ ratePerReel: unlocked ? sample.price : null, ratePerStory: null }, null);
  const chart = <section className="min-w-0"><h3 className="mb-4 text-lg">Recent Reel views</h3>
    <Columns rows={sample.reels.map((value,i) => ({ label: String(i+1), value }))} name="Views" format={num} line={person.medianViews} />
  </section>;
  return <>
    <MediaKit kit={kit} demo person={person} actions={actions} chartFallback={chart}
      unlock={!unlocked && <Button variant="outline" className="text-primary" onClick={spend}>Unlock for 1 sample credit</Button>}
      sections={{ Performance: (!jai || !unlocked) && chart, Work: (!jai || !unlocked) && chart }}>
      {unlocked && <DemoReport creator={sample} />}
    </MediaKit>
    <p className="mt-6 border-t pt-4 text-small text-body">Fictional profile and sample results. No real credits are spent.</p>
  </>;
}

export function SampleDrawer({ creator, actions, onClose }: { creator?: Sample; actions?: React.ReactNode; onClose: () => void }) {
  return <CreatorSheet name={creator?.name ?? demoQuery.initialData.person.name} onClose={onClose}>
    <DemoProfile creator={creator} actions={actions} />
  </CreatorSheet>;
}
