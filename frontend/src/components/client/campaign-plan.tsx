"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ListPlus, SearchX, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { NewListDialog } from "@/components/client/dialogs";
import { useCategories } from "@/components/client/filters";
import { useCreatorActions } from "@/components/client/use-creator-actions";
import { Field } from "@/components/field";
import { Empty, Loaded, PageHeader, Panel, Stat, Stats } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CITIES, LANGUAGES } from "@/config/options";
import { inr, num, rate } from "@/lib/format";
import { costPerThousand, planCampaign, usualViews, type Goal } from "@/lib/plan";
import { noFilters } from "@/lib/search";
import { creatorService } from "@/lib/services/creators";

type Brief = { goal: Goal; budget: number; categories: string[]; language: string; city: string };
const GOALS: { value: Goal; label: string }[] = [{ value: "views", label: "More views" }, { value: "installs", label: "App installs" }, { value: "sales", label: "Sales" }];
const MAX_CATEGORIES = 3;
const CHOOSE = "focus-ring h-11 w-full rounded-lg border border-input bg-card px-3";

/** For an owner who knows their product and budget, but not which creators to pick. */
export function CampaignPlan() {
  const [brief, setBrief] = useState<Brief>();
  return (
    <>
      <PageHeader title="Plan a campaign">Compare expected costs and typical views before posting a brief.</PageHeader>
      <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-[360px_minmax(0,1fr)]">
        <BriefForm onPlan={b => {
          setBrief(b);
          if (window.matchMedia("(max-width: 1279px)").matches) {
            requestAnimationFrame(() => document.getElementById("plan-results")?.focus());
          }
        }} />
        <section aria-label="Plan results" tabIndex={-1} id="plan-results" className="scroll-mt-20 focus:outline-none">
          {brief ? <Plan key={JSON.stringify(brief)} brief={brief} /> : (
            <Panel title="How we suggest creators" className="bg-subtle">
              <div className="space-y-4 px-5 pb-5 text-sm leading-relaxed text-body">
                <p>Choose a budget and up to three categories. We compare unlocked rates and typical video views to suggest up to eight creators.</p>
                <p>For sales and installs we also weigh engagement. These estimates use past performance and don’t predict conversions.</p>
                <Button asChild variant="outline"><Link href="/app/unlocked">Review unlocked creators</Link></Button>
              </div>
            </Panel>
          )}
        </section>
      </div>
    </>
  );
}

function BriefForm({ onPlan }: { onPlan: (b: Brief) => void }) {
  const all = useCategories();
  const [search, setSearch] = useState("");
  const [goal, setGoal] = useState<Goal>("views");
  const [budget, setBudget] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [language, setLanguage] = useState("");
  const [city, setCity] = useState("");
  const [tried, setTried] = useState(false);
  const amount = Number(budget);
  return (
    <Panel title="Your campaign" className="self-start">
      <form
        noValidate className="space-y-5 p-5 pt-1"
        onSubmit={(e) => { e.preventDefault(); setTried(true); if (amount > 0 && categories.length) onPlan({ goal, budget: amount, categories, language, city }); }}
      >
        <div><p className="mb-2 text-sm font-medium">What do you want most?</p><Segmented label="Goal" value={goal} onChange={setGoal} options={GOALS} /></div>
        <Field id="budget" label="Total budget for creators (₹)" error={tried && !(amount > 0) ? "Enter your budget." : undefined}>
          <Input id="budget" type="number" min={1} inputMode="numeric" placeholder="50000" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">What do your buyers follow? Pick up to {MAX_CATEGORIES}</legend>
          {all.length > 8 && <Input type="search" className="mb-2" aria-label="Find a category" placeholder="Find a category" value={search} onChange={e => setSearch(e.target.value)} />}
          <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto p-1">
            {all.filter(c => categories.includes(c) || c.toLowerCase().includes(search.trim().toLowerCase())).map((c) => {
              const on = categories.includes(c);
              return (
                <label key={c} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full bg-muted px-3.5 text-small font-medium transition-colors hover:bg-muted-hover has-checked:bg-secondary has-checked:text-primary has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:ring-3 has-focus-visible:ring-ring/40">
                  <input type="checkbox" className="accent-primary" checked={on} disabled={!on && categories.length >= MAX_CATEGORIES} onChange={() => setCategories(on ? categories.filter((x) => x !== c) : [...categories, c])} /> {c}
                </label>
              );
            })}
          </div>
          {!!search && !all.some(c => c.toLowerCase().includes(search.trim().toLowerCase())) && <p className="text-small text-body">No matching categories</p>}
          {tried && !categories.length && <p role="alert" className="mt-1.5 text-small text-destructive">Pick at least one.</p>}
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field id="language" label="Language"><select id="language" className={CHOOSE} value={language} onChange={(e) => setLanguage(e.target.value)}><option value="">Any</option>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field id="city" label="City"><select id="city" className={CHOOSE} value={city} onChange={(e) => setCity(e.target.value)}><option value="">All India</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <Button type="submit" className="w-full">Suggest creators</Button>
      </form>
    </Panel>
  );
}

function Plan({ brief }: { brief: Brief }) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const { openProfile, overlays } = useCreatorActions();
  const query = useQuery({
    queryKey: ["plan", brief],
    // shortcut: looks at the best 100 creators a category has within budget. Move the planning to the server if categories grow far past that.
    queryFn: async () => {
      const pages = await Promise.all(brief.categories.map((category) =>
        creatorService.search({ ...noFilters, category, language: brief.language, city: brief.city, minViews: 1, minPrice: 1, maxPrice: brief.budget }, "relevance", 1, 100)));
      return pages.flatMap((p) => p.items);
    },
  });
  return (
    <Loaded query={query}>
      {(creators) => {
        const plan = planCampaign(creators.filter((c) => !skipped.includes(c.id)), brief.budget, brief.goal);
        if (!plan.picks.length) return (
          <Panel><Empty icon={SearchX} title="No creators fit yet" action={skipped.length ? <Button variant="outline" onClick={() => setSkipped([])}>Restore removed creators</Button> : <Button asChild variant="outline"><Link href="/app/discover">Open Discover</Link></Button>}>Unlock creators in Discover to include their rates, or widen your filters.</Empty></Panel>
        );
        return (
          <div className="min-w-0">
            <Stats>
              <Stat label="Creators" value={plan.picks.length} note="One video from each" />
              <Stat label="Estimated cost" value={inr(plan.spent)} note={`${inr(brief.budget - plan.spent)} of your budget left`} />
              <Stat label="Usual views" value={num(plan.views)} note="If each video does as well as their recent ones" />
              <Stat label="Cost per 1,000 views" value={inr(plan.perThousand!)} />
            </Stats>
            {skipped.length > 0 && <Button variant="ghost" className="mb-3" onClick={() => setSkipped([])}>Restore removed creators ({skipped.length})</Button>}
            <Panel title="Suggested creators" note="Best value first. Remove one and we suggest the next." actions={<Button onClick={() => setSaving(true)}><ListPlus /> Save as shortlist</Button>}>
              <ul className="divide-y border-t">
                {plan.picks.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 pr-3">
                    <button onClick={() => openProfile(c.id)} className="focus-ring grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-subtle md:grid-cols-[1.4fr_1fr_1fr]">
                      <span className="flex min-w-0 items-center gap-3">
                        <Avatar name={c.name} src={c.avatar} />
                        <span className="min-w-0"><span className="block truncate font-medium">{c.name}</span><span className="block truncate text-small text-muted-foreground">{[c.category, c.city].filter(Boolean).join(", ")}</span></span>
                      </span>
                      <span className="text-right"><span className="block font-mono text-sm font-medium">{num(usualViews(c))} views</span><span className="block text-small text-muted-foreground">usually<span className="max-md:hidden">, on {num(c.followers)} followers</span></span></span>
                      <span className="text-right max-md:col-span-2 max-md:flex max-md:justify-between"><span className="block font-mono text-sm font-medium">{rate(c)}</span><span className="block text-small text-muted-foreground">{inr(costPerThousand(c)!)} per 1,000 views</span></span>
                    </button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Remove ${c.name}`} title="Suggest someone else" onClick={() => setSkipped([...skipped, c.id])}><X /></Button>
                  </li>
                ))}
              </ul>
              <p className="border-t px-5 py-3 text-small text-muted-foreground">Prices marked Est. are market estimates, so ask the creator first. Views are not a promise, and installs or sales depend on your product.</p>
            </Panel>
            {saving && <NewListDialog creatorIds={plan.picks.map((c) => c.id)} onClose={() => setSaving(false)} />}
            {overlays}
          </div>
        );
      }}
    </Loaded>
  );
}
