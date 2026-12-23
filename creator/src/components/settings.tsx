"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/components/app-provider";
import { Channel, Chip, type Tone } from "@/components/badges";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { WhatsappAlerts } from "@/components/whatsapp-alerts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { site } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { day } from "@/lib/format";
import { useInstagramUrl, useYouTubeUrl, type Home, type State } from "@/lib/home";
import { PLATFORMS, setPlatform, type Platform } from "@/lib/platform";
import { openInstagram, openYouTube, signOut } from "@/lib/session";

const ALL: Platform[] = ["instagram", "youtube"];
const STATE: Partial<Record<State, [string, Tone]>> = {
  connect: ["Not connected", "grey"], unlisted: ["Not listed", "warn"], draft: ["Profile not published", "warn"], checking: ["Being checked", "warn"],
  changes: ["Needs a change", "warn"], live: ["Live in Discover", "good"], hidden: ["Paused", "grey"], closed: ["Closed", "bad"],
};

export function Settings() {
  const homes = useQueries({ queries: ALL.map((p) => ({ queryKey: ["home", p], queryFn: () => api<Home>(`/creator/home?platform=${p}`) })) });
  const failed = homes.find((q) => q.error);
  const data = homes.every((q) => q.data) ? homes.map((q) => q.data!) : undefined;
  const query = { data, error: failed?.error ?? null, isFetching: homes.some((q) => q.isFetching), refetch: () => homes.forEach((q) => void q.refetch()) };
  return (
    <>
      <PageHeader title="Settings" />
      <Loaded query={query}>{(list) => <Content list={list} />}</Loaded>
    </>
  );
}

function Content({ list }: { list: Home[] }) {
  const { data: me } = useSession();
  return (
    <div className="max-w-3xl space-y-6">
      <Panel title="Login">
        <p className="px-5 pb-5 text-body">{me?.email ? <>You log in with <span className="font-medium text-foreground">{me.email}</span>.</> : "You log in with Instagram."} To change it, write to us at {site.contact}.</p>
      </Panel>
      <Panel title="Channels" note="Each channel has its own listing, deals and numbers. Your name and contact details are shared.">
        <ul className="divide-y border-t">{list.map((h) => <ChannelRow key={h.platform} home={h} />)}</ul>
      </Panel>
      <Panel title="Notifications">
        <p className="px-5 pb-5 text-body">Offers, replies and new matching campaigns appear under the bell at the top of every page, each linking to what needs doing.</p>
      </Panel>
      <WhatsappAlerts what="Get a message when a brand sends an offer, replies or writes to you, and when a new campaign fits you." />
      <DangerZone />
    </div>
  );
}

function ChannelRow({ home: h }: { home: Home }) {
  const instagram = useInstagramUrl().data?.url;
  const google = useYouTubeUrl().data?.url;
  const router = useRouter();
  const p = h.platform;
  const url = p === "youtube" ? google : instagram;
  const [state, tone] = STATE[h.state] ?? [h.state, "grey"];
  const [confirm, setConfirm] = useState<"pause" | "disconnect">();
  const show = useAction((visible: boolean) => api<void>(`/creator/visibility?platform=${p}`, { method: "POST", json: { visible } }), (_, v) => (v ? `@${h.handle} is back in Discover` : `@${h.handle} is paused`));
  const drop = useAction(() => api<void>(`/creator/platform?platform=${p}`, { method: "DELETE" }), () => `@${h.handle} is disconnected`);
  const has = h.state !== "connect";
  const back = useRef<HTMLElement | null>(null); // Focus goes back to the button that opened the dialog.
  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Channel platform={p} handle={has ? h.handle : undefined} className="text-[15px] text-foreground" />
        <Chip tone={tone}>{state}</Chip>
      </div>
      {has && <p className="text-small text-body">{h.connected ? `Insights import from ${PLATFORMS[p].label} with your permission.` : `Only public numbers are read${h.statsAt ? `, last on ${day(h.statsAt)}` : ""}. Connect to import your dashboard insights.`}</p>}
      <div className="flex flex-wrap gap-2">
        {!has && <Button size="sm" onClick={() => { setPlatform(p); router.push("/home"); }}>Add {PLATFORMS[p].label}</Button>}
        {has && !h.connected && url && <Button size="sm" variant="outline" onClick={() => (p === "youtube" ? openYouTube(url) : openInstagram(url))}>Connect for insights</Button>}
        {h.state === "live" && <Button size="sm" variant="outline" onClick={() => setConfirm("pause")}>Pause in Discover</Button>}
        {h.state === "hidden" && <Button size="sm" loading={show.busy} onClick={() => show.run([true])}>Show in Discover again</Button>}
        {h.proof && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm("disconnect")}>Disconnect</Button>}
      </div>
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(undefined)}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={() => { back.current = document.activeElement as HTMLElement | null; }} onCloseAutoFocus={(e) => { if (back.current?.isConnected) { e.preventDefault(); back.current.focus(); } }}>
          <DialogHeader>
            <DialogTitle>{confirm === "pause" ? `Pause @${h.handle}?` : `Disconnect @${h.handle}?`}</DialogTitle>
            <DialogDescription>{confirm === "pause"
              ? "Brands stop finding this channel and can't send new offers. Deals you already have carry on. You can show it again any time."
              : `This ${PLATFORMS[p].account} leaves Discover, its open deals are cancelled, and its prices, contacts, audience numbers and our access are deleted. Your login and your other channel stay.`}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setConfirm(undefined)}>Keep it</Button>
            {confirm === "pause"
              ? <Button loading={show.busy} onClick={() => show.run([false], () => setConfirm(undefined))}>Pause</Button>
              : <Button variant="destructive" loading={drop.busy} onClick={() => drop.run([], () => setConfirm(undefined))}>Disconnect</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </li>
  );
}

function DangerZone() {
  const router = useRouter();
  const queries = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const leave = useAction(() => api<void>("/creator/account", { method: "DELETE" }), () => "Your profile is deleted");
  return (
    <section aria-labelledby="danger" className="rounded-2xl border border-destructive/30 bg-card p-5">
      <h2 id="danger" className="display text-[19px] text-destructive">Delete my profile</h2>
      <p className="mt-2 text-body">Removes both channels from Discover, cancels your open deals, and deletes your contacts, prices, audience numbers and our access to your accounts. It can&apos;t be undone.</p>
      {open ? (
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); leave.run([], async () => { router.push("/"); await signOut(); queries.clear(); }); }}>
          <Field id="sure" label="Type delete to confirm"><Input id="sure" autoFocus autoComplete="off" autoCapitalize="none" className="max-w-60" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
          <div className="flex gap-2"><Button type="submit" variant="destructive" disabled={typed.trim().toLowerCase() !== "delete"} loading={leave.busy}>Delete my profile</Button><Button type="button" variant="ghost" onClick={() => { setOpen(false); setTyped(""); }}>Keep it</Button></div>
        </form>
      ) : <Button variant="destructive" className="mt-4" onClick={() => setOpen(true)}>Delete my profile…</Button>}
    </section>
  );
}
