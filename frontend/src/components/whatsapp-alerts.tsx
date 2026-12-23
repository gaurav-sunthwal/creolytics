"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Field } from "@/components/field";
import { Loaded, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

type Alerts = { ready: boolean; phone: string | null; suggested: string | null };

/** The same file in frontend/ and creator/. Change both. `what` says which alerts this side gets. */
export function WhatsappAlerts({ what }: { what: string }) {
  const query = useQuery({ queryKey: ["whatsapp"], queryFn: () => api<Alerts>("/notifications/whatsapp") });
  return (
    <Panel title="WhatsApp alerts" note={what}>
      <div className="px-5 pb-5">
        <Loaded query={query} skeleton={<p role="status" className="text-body">Loading…</p>}>{(a) => <Form key={a.phone} alerts={a} />}</Loaded>
      </div>
    </Panel>
  );
}

function Form({ alerts: { ready, phone, suggested } }: { alerts: Alerts }) {
  const [typed, setTyped] = useState(phone ?? suggested ?? "");
  const save = useAction((to: string) => api<void>("/notifications/whatsapp", { method: "PUT", json: { phone: to } }), (_, to) => (to ? "WhatsApp alerts are on" : "WhatsApp alerts are off"));
  if (!ready && !phone) return <p className="text-body">Coming soon. Until then, everything new appears under the bell at the top of the page.</p>;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.run([typed.trim()]); }}>
      <Field id="whatsapp" label="Your WhatsApp number" hint="By turning this on you agree to get WhatsApp messages from Creolytics about your campaigns and chats. You can turn it off here any time.">
        <Input id="whatsapp" type="tel" required autoComplete="tel" maxLength={20} className="max-w-60" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={save.busy && !!save.busyWith?.[0]} disabled={save.busy || !typed.trim() || typed.trim() === phone}>{phone ? "Change number" : "Turn on"}</Button>
        {phone && <Button type="button" variant="outline" loading={save.busy && !save.busyWith?.[0]} disabled={save.busy} onClick={() => save.run([""])}>Turn off</Button>}
      </div>
    </form>
  );
}
