import { TriangleAlert } from "lucide-react";
import { num, pct } from "@/lib/format";
import type { Detail } from "@/lib/services/creators";

const SIZE: Record<string, string> = { nano: "1K to 10K", micro: "10K to 1L", macro: "1L to 5L", mega: "5L to 10L", celebrity: "10L+" };
const PART: Record<string, string> = { engagement: "Engagement against peers", audience: "Audience quality", consistency: "Steady views", growth: "Growth", delivery: "Delivery record", paid_share: "Share of paid posts" };
const show = (key: string, v: number | null) => (v == null ? "Not enough data" : key === "engagement" ? pct(v) : key === "views_per_follower" ? v.toFixed(2) : num(v));

/** Key numbers beside what similar creators get, then strengths, concerns and warning signs, each with its reason. */
export function KeyNumbers({ detail }: { detail: Pick<Detail, "keyNumbers" | "signs" | "newScore"> }) {
  const k = detail.keyNumbers;
  const signs = detail.signs ?? [];
  if (!k && !signs.length) return null;
  return (
    <section className="space-y-4">
      {k && <>
        <h3 className="text-lg">Against similar creators</h3>
        <dl className="grid gap-3 @xl:grid-cols-3">
          {k.rows.map((r) => (
            <div key={r.key} className="rounded-xl border p-4">
              <dt className="text-small text-body">{r.label}</dt>
              <dd className="mt-1 font-mono text-xl">{show(r.key, r.value)}</dd>
              <dd className="mt-1 text-xs text-muted-foreground">
                {r.benchmark ? <>Usual: {show(r.key, r.benchmark.p25)} to {show(r.key, r.benchmark.p75)}, from {r.benchmark.sample_size} {r.benchmark.category === "All" ? "" : `${r.benchmark.category} `}creators with {SIZE[r.benchmark.size]} followers</> : "No benchmark yet: fewer than 30 similar creators"}
              </dd>
            </div>
          ))}
        </dl>
        {(k.strengths.length > 0 || k.concerns.length > 0) && (
          <ul className="space-y-1 text-sm">
            {k.strengths.map((s) => <li key={s}><span className="font-medium text-success">Strength:</span> {s}</li>)}
            {k.concerns.map((s) => <li key={s}><span className="font-medium text-warning">Concern:</span> {s}</li>)}
          </ul>
        )}
      </>}
      {signs.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning/5 p-4">
          <h4 className="flex items-center gap-2 font-medium"><TriangleAlert className="size-4 text-warning" /> Warning signs</h4>
          <ul className="mt-2 space-y-1 text-sm">
            {signs.map((s, i) => <li key={i}>{s.text}{s.url && s.url.startsWith("https://") && <> <a href={s.url} target="_blank" rel="noreferrer" className="text-primary underline">See the post</a></>}</li>)}
          </ul>
        </div>
      )}
      {detail.newScore && (
        <details className="rounded-xl border p-4">
          <summary className="cursor-pointer font-medium">New score, on trial: {detail.newScore.score ?? detail.newScore.reason}{detail.newScore.capped && " (held at 60 by a warning sign)"}</summary>
          <ul className="mt-3 space-y-1 text-sm">
            {detail.newScore.parts.map((p) => <li key={p.key} className="flex justify-between gap-4"><span>{PART[p.key]} <span className="text-muted-foreground">({p.weight} points)</span></span><span className="font-mono">{p.points ?? "Not enough data"}</span></li>)}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Parts without data are left out and the rest share their weight. We compare this with the current score before switching.</p>
        </details>
      )}
    </section>
  );
}
