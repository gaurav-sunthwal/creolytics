"use client";

import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleCheck, Link2Off, Plus } from "lucide-react";
import { Field } from "@/components/field";
import { Empty, PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { day } from "@/lib/format";
import { shareService } from "@/lib/services/share";
import { AGES, readShare } from "@/lib/share";

const onHash = (f: () => void) => { addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); };

/** What a creator sees on the link we sent them. The key is after the #, which browsers never send to a server. */
export function ShareForm() {
  const token = useSyncExternalStore(onHash, () => location.hash.slice(1), () => null);
  const link = useQuery({ queryKey: ["share", token], queryFn: () => shareService.open(token!), enabled: !!token, staleTime: Infinity });
  if (link.data) return <Form key={token} token={token!} link={link.data} />;
  if (token === "" || link.error)
    return (
      <div role="alert" className="rounded-2xl border bg-card">
        <Empty icon={Link2Off} title="This link didn't open" action={token ? <Button variant="outline" loading={link.isFetching} onClick={() => link.refetch()}>Try again</Button> : undefined}>
          {link.error?.message ?? "Part of the link is missing. Open it again from the message we sent you."}
        </Empty>
      </div>
    );
  return <PageSkeleton />;
}

const section = "space-y-4 rounded-2xl border bg-card p-5";

function Form({ token, link }: { token: string; link: Awaited<ReturnType<typeof shareService.open>> }) {
  const youtube = link.platform === "youtube";
  const prices = youtube ? [["youtube", "One video"]] : [["reel", "One reel"], ["story", "One story"]];
  const [rates, setRates] = useState<Record<string, string>>({});
  const [women, setWomen] = useState("");
  const [men, setMen] = useState("");
  const [ages, setAges] = useState<Record<string, string>>({});
  const [cities, setCities] = useState([0, 1, 2].map(() => ({ name: "", pct: "" })));
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const send = useMutation({ mutationFn: async () => shareService.send({ token, ...readShare({ rates, women, men, ages, cities }), email, phone, agreed }) });
  const city = (i: number, patch: Partial<(typeof cities)[number]>) => setCities(cities.map((c, n) => (n === i ? { ...c, ...patch } : c)));

  if (send.isSuccess)
    return (
      <div role="status" className="rounded-2xl border bg-card">
        <Empty icon={CircleCheck} title="Thank you, that's saved">Businesses on Creolytics will now see the details you gave. To change or remove them, reply to the person who sent you this link.</Empty>
      </div>
    );
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
      <div>
        <h1 className="text-[28px] leading-[1.15] sm:text-4xl">Tell businesses your real price and audience</h1>
        <p className="mt-3 text-body">For {link.name || `@${link.handle}`} (@{link.handle} on {youtube ? "YouTube" : "Instagram"}). Small businesses use Creolytics to find creators to pay for {youtube ? "videos" : "reels and stories"}. Fill in what you can. The link works once, until {day(link.expiresAt)}.</p>
      </div>

      <section className={section} aria-labelledby="s-price">
        <h2 id="s-price" className="text-xl">Your price</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {prices.map(([k, label]) => <Field key={k} id={`r-${k}`} label={`${label}, in rupees`}><Input id={`r-${k}`} inputMode="numeric" autoComplete="off" maxLength={14} value={rates[k] ?? ""} onChange={(e) => setRates({ ...rates, [k]: e.target.value })} /></Field>)}
        </div>
      </section>

      <section className={section} aria-labelledby="s-audience">
        <div>
          <h2 id="s-audience" className="text-xl">Your audience</h2>
          <p className="mt-1 text-small text-body">{youtube ? "Find these in YouTube Studio: Analytics, then Audience." : "Find these in the Instagram app: your profile, Professional dashboard, then your followers. Scroll down for gender, age and cities."}</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field id="women" label="Women, %"><Input id="women" inputMode="decimal" autoComplete="off" maxLength={6} value={women} onChange={(e) => setWomen(e.target.value)} /></Field>
          <Field id="men" label="Men, %"><Input id="men" inputMode="decimal" autoComplete="off" maxLength={6} value={men} onChange={(e) => setMen(e.target.value)} /></Field>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Ages, %</legend>
          <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {AGES.map((a) => <div key={a}><label htmlFor={`a-${a}`} className="text-small text-body">{a}</label><Input id={`a-${a}`} inputMode="decimal" autoComplete="off" maxLength={6} value={ages[a] ?? ""} onChange={(e) => setAges({ ...ages, [a]: e.target.value })} /></div>)}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Top cities</legend>
          {cities.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_6rem] gap-3">
              <Input aria-label={`City ${i + 1}`} placeholder="City" autoComplete="off" maxLength={60} value={c.name} onChange={(e) => city(i, { name: e.target.value })} />
              <Input aria-label={`City ${i + 1}, percent`} placeholder="%" inputMode="decimal" autoComplete="off" maxLength={6} value={c.pct} onChange={(e) => city(i, { pct: e.target.value })} />
            </div>
          ))}
          {cities.length < 5 && <Button type="button" variant="ghost" size="sm" onClick={() => setCities([...cities, { name: "", pct: "" }])}><Plus /> Add a city</Button>}
        </fieldset>
      </section>

      <section className={section} aria-labelledby="s-contact">
        <div><h2 id="s-contact" className="text-xl">Where businesses can reach you</h2><p className="mt-1 text-small text-body">Optional. Only a business that pays to open your profile sees this.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="email" label="Work email"><Input id="email" type="email" autoComplete="email" maxLength={320} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field id="phone" label="Phone"><Input id="phone" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        </div>
      </section>

      <label className="flex cursor-pointer items-start gap-3 py-1 text-body">
        <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="focus-ring mt-1 size-5 shrink-0 cursor-pointer rounded accent-primary" />
        <span>This is my account, or I manage it. Creolytics may list it and show what I filled in here to businesses that use Creolytics.</span>
      </label>
      {send.error && <p role="alert" className="text-destructive">{send.error.message}</p>}
      <Button type="submit" size="lg" className="w-full" loading={send.isPending}>Share my details</Button>
    </form>
  );
}
