"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowUp, Check, Sparkles } from "lucide-react";
import { Loaded, PageHeader } from "@/components/page";
import { PAY, RATES, type Data } from "@/components/profile";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api, ApiError } from "@/lib/api";
import { inr } from "@/lib/format";
import type { State } from "@/lib/home";
import type { SharedAudience } from "@/lib/share";
import { cn } from "@/lib/utils";

type Line = { role: "creator" | "assistant"; text: string };
type Draft = Partial<{
  name: string; category: string; city: string; stateName: string; gender: string; languages: string[]; about: string;
  paymentTypes: string[]; rates: Record<string, number>; email: string; phone: string; audience: SharedAudience;
}>;
type Turn = { reply: string; suggestions: string[]; updates: Draft };

/** Finishing the profile by chatting. The assistant proposes; the card shows what will be saved; the creator ticks consent and publishes. */
export function Onboarding() {
  const query = useQuery({ queryKey: ["profile"], queryFn: () => api<Data>("/creator/profile") });
  return <Loaded query={query}>{(data) => <Chat data={data} />}</Loaded>;
}

function Chat({ data: d }: { data: Data }) {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [down, setDown] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(d.agreed);
  const opened = useRef(false);
  const end = useRef<HTMLDivElement>(null);

  const send = async (history: Line[]) => {
    setBusy(true);
    setSuggestions([]);
    try {
      const t = await api<Turn>("/creator/onboarding", { method: "POST", json: { messages: history, draft }, timeout: 45_000 });
      setLines([...history, { role: "assistant", text: t.reply }]);
      setSuggestions(t.suggestions);
      setDraft((x) => ({ ...x, ...t.updates, rates: { ...x.rates, ...t.updates.rates }, audience: t.updates.audience ? { ...x.audience, ...t.updates.audience } : x.audience }));
      setDown(null);
    } catch (e) {
      setDown(e instanceof ApiError ? e.message : "The assistant didn't answer. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const say = (words: string) => {
    if (!words.trim() || busy) return;
    const history = [...lines, { role: "creator" as const, text: words.trim() }];
    setLines(history);
    setText("");
    void send(history);
  };

  useEffect(() => {
    if (opened.current) return; // Strict mode runs effects twice in development.
    opened.current = true;
    void send([]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [lines, busy]);

  // What will be saved: the profile as it is, with the chat's answers on top.
  const rates = { ...Object.fromEntries(Object.entries(d.rates).filter(([, v]) => v != null)), ...draft.rates } as Record<string, number>;
  const audience = { ...d.audience, ...draft.audience };
  const v = {
    name: draft.name ?? d.name, category: draft.category ?? d.category, city: draft.city ?? d.city, stateName: draft.stateName ?? d.stateName,
    gender: draft.gender ?? d.gender, languages: draft.languages ?? d.languages, about: draft.about ?? d.about, paymentTypes: draft.paymentTypes ?? d.paymentTypes,
  };
  const email = draft.email ?? d.contacts.email;
  const missing = [!v.name && "your name", !v.category && "a category", !v.city && "your city", !email && "a work email"].filter(Boolean) as string[];

  const publish = useAction(
    () => api<{ state: State }>("/creator/profile", { method: "PUT", json: { ...v, rates, email: draft.email ?? "", phone: draft.phone ?? "", agreed, ...(!d.connected && !d.audienceSource ? { audience } : d.platform === "youtube" && draft.audience?.cities ? { audience: { cities: draft.audience.cities } } : {}) } }),
    (r) => (r.state === "live" ? { title: "You're live", description: "Brands can find you in Discover now." } : { title: "Sent for a check", description: "A person on our team will look at it. We'll tell you here." }),
  );

  return (
    <>
      <PageHeader title="Finish your profile" actions={<Button asChild variant="ghost"><Link href="/profile">Use the form instead</Link></Button>}>
        @{d.handle}. Chat with our assistant: it already read your {d.platform === "youtube" ? "channel" : "account"} and only asks what it can&apos;t find.
      </PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Chat with the assistant" className="flex h-[min(70vh,44rem)] flex-col overflow-hidden rounded-2xl border bg-card">
          <div role="log" aria-live="polite" className="flex-1 space-y-4 overflow-y-auto p-5">
            {d.comment && <p className="rounded-xl bg-muted px-4 py-3 text-small text-body"><span className="font-medium text-foreground">Our team asked for a change: </span>{d.comment}</p>}
            {lines.map((l, i) => (
              <div key={i} className={cn("flex gap-3", l.role === "creator" && "justify-end")}>
                {l.role === "assistant" && <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Sparkles className="size-4" /></span>}
                <p className={cn("max-w-[34rem] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap", l.role === "assistant" ? "rounded-tl-sm bg-muted" : "rounded-tr-sm bg-primary text-white")}>
                  <span className="sr-only">{l.role === "assistant" ? "Assistant: " : "You: "}</span>{l.text}
                </p>
              </div>
            ))}
            {busy && <div className="flex gap-3"><span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Sparkles className="size-4" /></span><p className="rounded-2xl rounded-tl-sm bg-muted px-4 py-2.5 text-small text-body">Thinking…</p></div>}
            {down && (
              <div className="rounded-xl border border-border-strong px-4 py-3 text-small text-body">
                {down}
                <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => void send(lines)}>Try again</Button><Button size="sm" variant="ghost" asChild><Link href="/profile">Use the form</Link></Button></div>
              </div>
            )}
            <div ref={end} />
          </div>
          {!!suggestions.length && !busy && (
            <div className="flex flex-wrap gap-2 px-5 pb-3">
              {suggestions.map((s) => <button key={s} type="button" onClick={() => say(s)} className="focus-ring touch-target min-h-9 rounded-full border border-border-strong px-3.5 text-small font-medium transition-colors hover:bg-muted">{s}</button>)}
            </div>
          )}
          <form className="flex items-end gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); say(text); }}>
            <label htmlFor="say" className="sr-only">Your answer</label>
            <textarea
              id="say" rows={1} maxLength={1000} value={text} placeholder="Type your answer…" onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); say(text); } }}
              className="focus-ring max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-border-strong bg-card px-4 py-2.5 text-[15px]"
            />
            <Button type="submit" size="icon" aria-label="Send" disabled={busy || !text.trim()}><ArrowUp /></Button>
          </form>
        </section>

        <aside aria-label="Your profile so far" className="rounded-2xl border bg-card lg:sticky lg:top-24">
          <h2 className="px-5 pt-5 text-base font-semibold">Your profile</h2>
          <p className="px-5 text-small text-body">This is what brands will see. Tell the assistant to change anything.</p>
          <dl className="mt-3 divide-y border-y text-small">
            <Row label="Name" value={v.name} needed />
            <Row label="Category" value={v.category} needed />
            <Row label="Lives in" value={[v.city, v.stateName].filter(Boolean).join(", ")} needed />
            <Row label="Posts in" value={v.languages.join(", ")} />
            <Row label="Prices" value={RATES[d.platform].filter(([k]) => rates[k]).map(([k, label]) => `${label}: ${inr(rates[k])}`).join(" · ")} />
            <Row label="Works for" value={PAY.filter(([k]) => v.paymentTypes.includes(k)).map(([, l]) => l).join(", ")} />
            <Row label="Work email" value={email} needed />
            <Row label="Phone" value={draft.phone ?? d.contacts.phone} />
            <Row label="Top cities" value={(audience.cities ?? []).map((c) => `${c.name} ${c.pct}%`).join(", ")} />
            {v.about && <div className="px-5 py-3"><dt className="text-muted-foreground">What you post</dt><dd className="mt-1 text-body">{v.about}</dd></div>}
          </dl>
          <div className="space-y-4 p-5">
            <label className="flex cursor-pointer items-start gap-3 text-small text-body">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="focus-ring mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-primary" />
              <span>This is my account, or I manage it. Creolytics may list it, with my public {d.platform === "youtube" ? "YouTube" : "Instagram"} numbers and what I gave here, for brands that use Creolytics.</span>
            </label>
            <Button className="w-full" size="lg" disabled={!!missing.length || !agreed} loading={publish.busy} onClick={() => publish.run([], () => router.push("/home"))}>Publish my profile</Button>
            {!!missing.length && <p className="text-small text-body">Still needed: {missing.join(", ")}.</p>}
          </div>
        </aside>
      </div>
    </>
  );
}

function Row({ label, value, needed }: { label: string; value?: string | null; needed?: boolean }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 px-5 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("flex items-start gap-1.5", !value && "text-muted-foreground")}>
        {value ? <><Check aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary" />{value}</> : needed ? "Still needed" : "Optional"}
      </dd>
    </div>
  );
}
