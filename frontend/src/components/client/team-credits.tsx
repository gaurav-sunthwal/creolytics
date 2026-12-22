"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loaded, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

type Person = { memberId: string; name: string; email: string; role: string; limit: number | null; thisMonth: number; spent: number; byDay: [string, number][] };
type Usage = { people: Person[]; unassigned: number; days: number; canSetLimits: boolean };

/** Credits each teammate spent, and the monthly limit the owner set for them. */
export function TeamCredits() {
  const q = useQuery({ queryKey: ["credit-usage"], queryFn: () => api<Usage>("/credits/usage") });
  return (
    <Panel title="Credits by person" note="Unlocks in the last 30 days">
      <Loaded query={q}>
        {(u) => (
          <div className="px-5 pb-5">
            <ul className="divide-y">{u.people.map((p) => <Row key={p.memberId} p={p} canSet={u.canSetLimits} />)}</ul>
            {u.unassigned > 0 && <p className="mt-3 text-small text-body">{u.unassigned} earlier unlocks were made before we recorded who spent each credit.</p>}
          </div>
        )}
      </Loaded>
    </Panel>
  );
}

function Row({ p, canSet }: { p: Person; canSet: boolean }) {
  const [limit, setLimit] = useState(p.limit == null ? "" : String(p.limit));
  const save = useAction(() => api<void>(`/account/members/${p.memberId}/limit`, { method: "PUT", json: { monthlyCredits: limit === "" ? null : Number(limit) } }), () => `Limit saved for ${p.name}`);
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="min-w-0 flex-1"><span className="block font-medium">{p.name}</span><span className="text-small text-muted-foreground">{p.spent} in 30 days · {p.thisMonth} this month{p.limit != null ? ` of ${p.limit}` : ""}</span></span>
      {canSet ? <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); save.run([]); }}>
        <Input aria-label={`Monthly limit for ${p.name}`} className="h-9 w-28" type="number" min={0} placeholder="No limit" value={limit} onChange={(e) => setLimit(e.target.value)} />
        <Button size="sm" variant="outline" type="submit" loading={save.busy}>Set</Button>
      </form> : <span className="text-small text-body">{p.limit == null ? "No limit" : `Limit ${p.limit} a month`}</span>}
    </li>
  );
}
