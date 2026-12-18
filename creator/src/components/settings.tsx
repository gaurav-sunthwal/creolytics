"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/components/app-provider";
import { Field } from "@/components/field";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { site } from "@/config/site";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { useHome, useInstagramUrl, type Home } from "@/lib/home";
import { openInstagram, signOut } from "@/lib/session";

export function Settings() {
  return <><PageHeader title="Settings" /><Loaded query={useHome()}>{(home) => <Content home={home} />}</Loaded></>;
}

const body = "flex flex-wrap items-center justify-between gap-4 px-5 pb-5 text-body";

function Content({ home }: { home: Home }) {
  const { data: me } = useSession();
  const { data: instagram } = useInstagramUrl();
  const show = useAction((visible: boolean) => api<void>("/creator/visibility", { method: "POST", json: { visible } }), (_, v) => (v ? "Brands can see you again" : "You're hidden from brands"));
  return (
    <div className="max-w-3xl space-y-5">
      <Panel title="Instagram">
        <div className={body}>
          <p className="min-w-0 flex-1 basis-64">{home.proof ? <>@{home.handle} is connected. {home.instagramConnected ? "Your audience numbers come straight from Instagram." : "Brands see your public numbers."}</> : "No account connected yet."}</p>
          {!home.instagramConnected && instagram?.url && <Button variant="outline" onClick={() => openInstagram(instagram.url!)}>{home.proof ? "Share my real audience" : "Connect Instagram"}</Button>}
        </div>
      </Panel>
      {(home.state === "live" || home.state === "hidden") && (
        <Panel title={home.state === "live" ? "Take a break" : "You're hidden"}>
          <div className={body}>
            <p className="min-w-0 flex-1 basis-64">{home.state === "live" ? "Hide your profile from Discover. No new offers come in, and deals you already have carry on." : "Show your profile in Discover again."}</p>
            <Button variant={home.state === "live" ? "outline" : "default"} loading={show.busy} onClick={() => show.run([home.state === "hidden"])}>{home.state === "live" ? "Hide me" : "Show me again"}</Button>
          </div>
        </Panel>
      )}
      <Panel title="Your login"><p className="px-5 pb-5 text-body">{me?.email ? `You log in with ${me.email}.` : "You log in with Instagram."} To change it, write to us at {site.contact}.</p></Panel>
      <Leave />
    </div>
  );
}

function Leave() {
  const router = useRouter();
  const queries = useQueryClient();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const leave = useAction(() => api<void>("/creator/account", { method: "DELETE" }), () => "Your profile is deleted");
  return (
    <Panel title="Delete my profile">
      <div className="space-y-4 px-5 pb-5 text-body">
        <p>This takes you out of Discover, cancels your open deals, and deletes your contacts, prices, audience numbers and our access to your Instagram. It can&apos;t be undone.</p>
        {open ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); leave.run([], async () => { router.push("/"); await signOut(); queries.clear(); }); }}>
            <Field id="sure" label="Type delete to confirm"><Input id="sure" autoFocus autoComplete="off" autoCapitalize="none" className="max-w-60" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
            <div className="flex gap-2"><Button type="submit" variant="destructive" disabled={typed.trim().toLowerCase() !== "delete"} loading={leave.busy}>Delete my profile</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Keep it</Button></div>
          </form>
        ) : <Button variant="destructive" onClick={() => setOpen(true)}>Delete my profile</Button>}
      </div>
    </Panel>
  );
}
