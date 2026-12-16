"use client";

import { useState } from "react";
import { AtSign, Copy } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/field";
import { Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { full } from "@/lib/format";
import { useInstagramUrl, type Home } from "@/lib/home";
import { openInstagram, SLOW } from "@/lib/session";

/** Proving the Instagram account: with Instagram itself, or with a code in the bio. */
export function Connect({ home }: { home: Home }) {
  const { data } = useInstagramUrl();
  return (
    <div className="space-y-5">
      {data?.url && (
        <Panel title="Connect with Instagram">
          <div className="px-5 pb-5">
            <p className="max-w-prose text-body">Log in on Instagram and allow access. This proves the account is yours, and shows brands your real audience: age, gender and cities. We can&apos;t post, read your messages or see your password.</p>
            <Button className="mt-4" onClick={() => openInstagram(data.url!)}><AtSign /> Connect Instagram</Button>
          </div>
        </Panel>
      )}
      <BioProof home={home} other={!!data?.url} />
      <Panel title="What your account needs">
        <ul className="divide-y border-t text-body">
          {[
            `At least ${full(home.minFollowers)} followers`,
            "A Business or Creator account. It's free to switch: in Instagram open Settings, then Account type and tools",
            "A post in the last 30 days",
          ].map((x) => <li key={x} className="px-5 py-3">{x}</li>)}
        </ul>
      </Panel>
    </div>
  );
}

function BioProof({ home, other }: { home: Home; other: boolean }) {
  const [handle, setHandle] = useState(home.handle);
  const [changing, setChanging] = useState(false);
  const get = useAction((h: string) => api<{ code: string }>("/creator/bio-code", { method: "POST", json: { handle: h } }));
  const check = useAction(() => api<void>("/creator/bio-check", { method: "POST", timeout: SLOW }), () => "Your Instagram account is connected");
  const copy = () => navigator.clipboard.writeText(home.code!).then(() => toast.success("Code copied"), () => toast.error("Couldn't copy. Select the code and copy it."));
  return (
    <Panel title={other ? "Or put a code in your bio" : "Show us the account is yours"}>
      <div className="space-y-5 px-5 pb-5">
        {!home.code || changing ? (
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); get.run([handle], () => setChanging(false)); }}>
            <Field id="handle" label="Your Instagram name" className="min-w-0 flex-1 basis-60"><Input id="handle" required autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={300} placeholder="riddhi.styles" value={handle} onChange={(e) => setHandle(e.target.value)} /></Field>
            <Button type="submit" loading={get.busy}>Get my code</Button>
          </form>
        ) : (
          <>
            <ol className="space-y-5">
              <li><p className="font-medium">1. Copy this code</p>
                <div className="mt-2 flex items-center gap-2"><code className="rounded-lg bg-subtle px-4 py-2.5 font-mono text-lg select-all">{home.code}</code><Button variant="outline" size="icon" aria-label="Copy the code" onClick={copy}><Copy /></Button></div></li>
              <li><p className="font-medium">2. Paste it anywhere in the bio of @{home.handle}</p><p className="text-small text-body">In Instagram: your profile, Edit profile, Bio. Keep the rest of your bio.</p></li>
              <li><p className="font-medium">3. Come back and check</p><p className="text-small text-body">You can take the code out again once we&apos;ve seen it.</p></li>
            </ol>
            <div className="flex flex-wrap gap-2"><Button loading={check.busy} onClick={() => check.run([])}>I&apos;ve added it, check now</Button><Button variant="ghost" onClick={() => setChanging(true)}>Use another account</Button></div>
          </>
        )}
      </div>
    </Panel>
  );
}
