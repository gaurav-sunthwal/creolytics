"use client";

import { useState } from "react";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/segmented";
import { AtSign, SquarePlay } from "lucide-react";
import { Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { full } from "@/lib/format";
import { useInstagramUrl, useYouTubeUrl, type Home } from "@/lib/home";
import { PLATFORMS, setPlatform } from "@/lib/platform";
import { openInstagram, openYouTube } from "@/lib/session";

const NEEDS = {
  instagram: (min: number, days: number) => [
    ...(min ? [`At least ${full(min)} followers`] : []),
    "A Business or Creator account. It's free to switch: in Instagram open Settings, then Account type and tools",
    "Linked to a Facebook Page: in Instagram, Edit profile, then Page",
    ...(days ? [`A post in the last ${days} days`] : []),
  ],
  youtube: (min: number, days: number) => [...(min ? [`At least ${full(min)} subscribers, shown publicly`] : []), ...(days ? [`A video in the last ${days} days`] : [])],
};

/** Proving the account with the platform itself: Instagram, or Google for YouTube. That also brings in the audience. */
export function Connect({ home }: { home: Home }) {
  const instagram = useInstagramUrl();
  const google = useYouTubeUrl();
  const youtube = home.platform === "youtube";
  const connection = youtube ? google : instagram;
  const url = connection.data?.url;
  const other = home.platforms[youtube ? "instagram" : "youtube"];
  return (
    <div className="space-y-5">
      {(!other || other.state === "connect") && <Segmented value={home.platform} onChange={setPlatform} label="Connect a channel" options={[{ value: "instagram", label: "Instagram" }, { value: "youtube", label: "YouTube" }]} />}
      <Panel title={youtube ? "YouTube" : "Instagram"}>
        <div className="px-5 pb-5">
          <p className="max-w-prose text-body">
            {youtube
              ? "Use the Google account that owns your channel. Allow read access to import views, watch time, subscribers and audience reports."
              : "Use the Facebook account linked to your professional Instagram. Allow insights access to import reach, interactions and audience reports."}
          </p>
          {connection.isPending ? <p role="status">Checking connection…</p> : url ? (
            <Button className="mt-4" onClick={() => (youtube ? openYouTube(url) : openInstagram(url))}>{youtube ? <><SquarePlay /> Connect YouTube</> : <><AtSign /> Connect Instagram</>}</Button>
          ) : (
            <p className="mt-4 text-small text-body">Dashboard connection is unavailable. Verify your public account below and connect for private insights later.</p>
          )}
        </div>
      </Panel>
      <BioCheck key={home.platform} home={home} />
      <Panel title={`What your ${PLATFORMS[home.platform].account} needs`}>
        <ul className="divide-y border-t text-body">{NEEDS[home.platform](home.minFollowers, home.maxIdleDays).map((x) => <li key={x} className="px-5 py-3">{x}</li>)}</ul>
      </Panel>
    </div>
  );
}


function BioCheck({ home }: { home: Home }) {
  const [link, setLink] = useState(home.handle);
  const code = useAction(() => api("/creator/bio-code", { method: "POST", json: { handle: link.trim() } }));
  const check = useAction(() => api("/creator/bio-check", { method: "POST", timeout: 60000 }), () => "Account verified");
  return <details className="rounded-2xl border bg-card p-5" open={!!home.code}>
    <summary className="cursor-pointer font-semibold">Verify with a profile link instead</summary>
    <p className="mt-2 text-small text-body">This imports public stats only. A link alone cannot grant access to private dashboard data.</p>
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); code.run([]); }}>
      <Input className="min-w-0 flex-1 basis-52" aria-label="Handle or channel link" required placeholder="@handle or profile link" value={link} onChange={e => setLink(e.target.value)} />
      <Button variant="outline" type="submit" loading={code.busy}>Get code</Button>
    </form>
    {home.code && <div className="mt-4 space-y-3 text-sm"><p>Add <strong className="select-all font-mono">{home.code}</strong> to the {PLATFORMS[home.platform].where} of @{home.handle}. Remove it after verification.</p>
      <Button loading={check.busy} onClick={() => check.run([])}>Check my code</Button>
    </div>}
  </details>;
}
