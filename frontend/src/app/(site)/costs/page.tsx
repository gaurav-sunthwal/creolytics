import type { Metadata } from "next";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { site } from "@/config/site";
import { USD, free, inputs as i, model, stageTotal, stages } from "@/lib/costs";
import { full, inr } from "@/lib/format";

export const metadata: Metadata = { title: "Running costs", robots: { index: false } };

const m = model();
const range = (r: { low: number; high: number }) => (r.low === r.high ? inr(r.low) : `${inr(r.low)} to ${inr(r.high)}`);
const mb = (n: number) => `${Math.round(n)} MB`;
const num = "text-right whitespace-nowrap font-mono text-small tabular-nums";
const wrapCell = "whitespace-normal";
const link = "text-primary underline underline-offset-4";

const stack = [
  ["Vercel", "The website and the three apps (Next.js)."],
  ["Render", "The API: sign-in, credits, approvals, and the jobs that refresh creator stats. One free web service."],
  ["Neon", "Postgres for every record. It sleeps after 5 minutes without queries, which is what keeps it free."],
  ["Cloudflare R2", "Creator pictures and a nightly database backup. Instagram picture links expire, so we keep our own copy."],
  ["cron-job.org", "Free scheduler. Pings Render every 10 minutes so it doesn't sleep, and starts the nightly jobs."],
  ["Creator data", "Instagram's official Business Discovery API for creator and business accounts, the YouTube Data API, and context.dev's 1,000 free credits for X."],
];

const limits: [string, string, string, string][] = [
  ["Vercel transfer", `${free.vercelGB} GB a month`, `${m.transferGB} GB (${full(m.pageViews)} page views)`, "Fits"],
  ["Vercel image resizing", `${full(free.vercelImages)} a month`, "None, if pictures come straight from R2", "Turn off resizing for creator pictures"],
  ["Render hours", `${free.renderHours} a month`, "744, one service awake all month", "Only one free service fits"],
  ["Render server", "512 MB memory, 0.1 CPU", "A light API with a few hundred calls an hour", "Fits; slow first response after a restart"],
  ["Neon storage", `${free.neonGB} GB`, `${mb(m.firstYearMB)} after a year`, `Full in about ${m.yearsInFreeDb.toFixed(1)} years`],
  ["Neon compute", `${free.neonCuHours} CU-hours a month`, `${m.cuHours}, awake ${i.dbAwakeHours} hours a day`, "Tight; see below"],
  ["R2 storage", `${free.r2GB} GB`, `${m.r2GB} GB of pictures, plus backups`, "Fits"],
  ["Resend email", `${full(free.resendMonth)} a month, 100 a day`, `About ${full(m.emails)}`, "Fits"],
  ["Instagram API", `About ${free.metaPerHour} calls an hour`, `${full(m.refreshPerDay)} refreshes a day, about ${Math.ceil(m.refreshHours)} hours of calls`, "Fits, run overnight"],
  ["context.dev", `${full(free.contextCredits)} credits a month`, "X look-ups only", "Cap X look-ups at 30 a day"],
];

const storage: [string, string, number][] = [
  ["Creators", `${full(i.creators)} profiles with rates, contacts and recent posts`, m.mb.creators],
  ["Stat history", `A snapshot every ${i.refreshDays} days, for growth charts`, m.mb.snapshots],
  ["Audit log", `About ${full(i.eventsPerDay)} actions a day`, m.mb.audit],
  ["Accounts, lists, requests", "Clients, analysts, shortlists, approvals", m.mb.accounts],
];

const rules = [
  ["The keep-awake ping must not touch the database", `If it does, Neon never sleeps and needs ${m.alwaysOnCuHours} CU-hours, almost twice the free ${free.neonCuHours}. On the free plan Neon then stops the database until the next month.`],
  ["Refresh creators in one nightly window", "Run all of the day's refreshes back to back, so the database wakes once instead of every hour."],
  ["Archive old audit rows to R2", `The audit log is most of the data. Moving rows older than 90 days to R2 as files keeps about ${full(m.creatorsInFreeDb)} creators inside Neon's free ${free.neonGB} GB.`],
  ["Back up every night", "Free Neon keeps only a short restore window. A nightly copy to R2 costs nothing at this size."],
  ["Serve pictures from R2 without resizing", `Vercel's free plan resizes only ${full(free.vercelImages)} pictures a month, and look-ups would use that up in days.`],
  ["Keep one free service on Render", "750 free hours cover one service awake all month. A second one would make both stop near month end."],
  ["Limit free look-ups per visitor", "Add Cloudflare Turnstile (free) and a daily cap, so a bot can't use the month's free credits in an hour."],
];

const sources = [
  ["Neon plans and limits", "https://neon.com/docs/introduction/plans"],
  ["Neon free plan questions", "https://neon.com/faqs/free-plan-limits-and-quotas"],
  ["Render free tier", "https://render.com/docs/free"],
  ["Render pricing", "https://render.com/pricing"],
  ["Vercel Hobby plan and fair use", "https://vercel.com/docs/limits/fair-use-guidelines"],
  ["Cloudflare R2 pricing", "https://developers.cloudflare.com/r2/pricing/"],
  ["Instagram Business Discovery", "https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery"],
  ["Resend pricing", "https://resend.com/pricing"],
  ["context.dev plans, from third-party summaries", "https://apis.io/plans/contextdev/contextdev-plans-pricing/"],
];

function Section({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-h2">{title}</h2>
      {intro && <p className="mt-3 max-w-prose text-body">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function Page() {
  return (
    <div className="wrap space-y-16 py-14 lg:space-y-24 lg:py-20">
      <section>
        <h1 className="max-w-3xl text-display">What {site.name} costs to run, on free tiers</h1>
        <p className="mt-3 max-w-2xl text-lg leading-[1.55] text-body">
          With {full(i.creators)} creators and {full(i.visitorsPerDay)} visitors a day, every tool fits a free plan. The first bill arrives when clients start paying. The domain is left out, since the client picks it.
        </p>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((s) => (
            <div key={s.name} className="rounded-2xl border bg-card p-6">
              <p className="text-small text-muted-foreground">{s.name}</p>
              <p className="mt-2 text-title font-semibold tabular-nums">{range(stageTotal(s.items))}</p>
              <p className="mt-1 text-small text-body">{s.who}, per month</p>
            </div>
          ))}
        </div>
      </section>

      <Section title="How it fits together">
        <dl className="grid gap-x-12 gap-y-5 md:grid-cols-2">
          {stack.map(([k, v]) => (
            <div key={k}><dt className="font-medium">{k}</dt><dd className="mt-1 text-body">{v}</dd></div>
          ))}
        </dl>
      </Section>

      <Section title="Free limits against our usage" intro={`At ${full(i.creators)} creators and ${full(i.visitorsPerDay)} visitors a day. Limits were checked on 13 December 2026.`}>
        <div className="overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent"><TableHead>Limit</TableHead><TableHead>Free</TableHead><TableHead>We use</TableHead><TableHead className="hidden md:table-cell">Verdict</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {limits.map(([what, allowance, use, verdict]) => (
                <TableRow key={what}>
                  <TableCell className={`font-medium ${wrapCell}`}>{what}</TableCell>
                  <TableCell className={`text-body ${wrapCell}`}>{allowance}</TableCell>
                  <TableCell className={`text-body ${wrapCell}`}>{use}</TableCell>
                  <TableCell className={`hidden text-body md:table-cell ${wrapCell}`}>{verdict}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section
        title="How much fits in Neon"
        intro={`The free plan gives ${free.neonGB} GB of storage and ${free.neonCuHours} CU-hours of compute a month. At the smallest size (${free.neonMinCu} CU) that is ${free.neonCuHours / free.neonMinCu} hours awake, and a month has 720.`}
      >
        <div className="overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent"><TableHead>Data</TableHead><TableHead className="hidden sm:table-cell">What it holds</TableHead><TableHead className="text-right">First year</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {storage.map(([what, holds, size]) => (
                <TableRow key={what}>
                  <TableCell className={`font-medium ${wrapCell}`}>{what}</TableCell>
                  <TableCell className={`hidden text-body sm:table-cell ${wrapCell}`}>{holds}</TableCell>
                  <TableCell className={num}>{mb(size)}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell className={`font-medium ${wrapCell}`}>Total with Postgres overhead</TableCell>
                <TableCell className={`hidden text-body sm:table-cell ${wrapCell}`}>Then about {mb(m.yearlyGrowthMB)} more each year</TableCell>
                <TableCell className={num}>{mb(m.firstYearMB)} of {full(free.neonGB * 1000)} MB</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
        <ul className="mt-6 max-w-prose list-disc space-y-2 pl-5 text-body">
          <li>Storage lasts about {m.yearsInFreeDb.toFixed(1)} years as it is, or holds about {full(m.creatorsInFreeDb)} creators if old audit rows move to R2.</li>
          <li>Compute is the limit you hit first. Awake {i.dbAwakeHours} hours a day uses {m.cuHours} of the {free.neonCuHours} CU-hours. When clients use the app most of the day, move to Neon&apos;s Launch plan: no monthly fee, $0.106 per CU-hour and $0.35 per GB, about $10 to $20 a month at this size.</li>
          <li>Pictures never go in the database. They sit in R2, which holds {m.r2GB} GB for {full(i.creators)} creators against {free.r2GB} GB free.</li>
        </ul>
      </Section>

      <Section title="What you pay as you grow" intro={`Dollar prices are converted at ₹${USD} to $1. Each stage lists only what changes to a paid plan.`}>
        <div className="space-y-3">
          {stages.map((s) => (
            <div key={s.name} className="rounded-2xl border bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <div><h3 className="text-lg font-medium">{s.name}</h3><p className="text-small text-muted-foreground">{s.who}</p></div>
                <p className="font-mono text-small tabular-nums">{range(stageTotal(s.items))} a month</p>
              </div>
              {s.items.length ? (
                <ul className="mt-3 space-y-1 text-body">
                  {s.items.map((x) => (
                    <li key={x.what} className="flex justify-between gap-6">
                      <span>{x.what}</span>
                      <span className="shrink-0 font-mono text-small tabular-nums">{x.low === x.high ? `$${x.low}` : `$${x.low} to $${x.high}`}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-body">Every service on its free plan.</p>
              )}
            </div>
          ))}
        </div>
        <p className="mt-4 max-w-prose text-small text-muted-foreground">
          Razorpay also keeps 2% plus GST of each payment, about 2.4% of revenue. Vercel can be swapped for a host that allows commercial use on a free plan, but that means re-testing the app there.
        </p>
      </Section>

      <Section title="Rules that keep it free">
        <dl className="divide-y rounded-2xl border bg-card">
          {rules.map(([k, v]) => (
            <div key={k} className="grid gap-1 p-5 md:grid-cols-[18rem_1fr] md:gap-8">
              <dt className="font-medium">{k}</dt><dd className="text-body">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Not in these numbers">
        <ul className="max-w-prose list-disc space-y-1 pl-5 text-body">
          <li>The domain, which the client chooses and pays for</li>
          <li>Analysts. Re-checking {full(i.creators)} creators every 60 days takes about 6 people, ₹1.5L to ₹2.1L a month at ₹25,000 to ₹35,000 each. Interns or a longer interval cost less. No tool choice changes this.</li>
          <li>GST, founder and developer time</li>
          <li>Legal review: Instagram&apos;s terms, and consent under India&apos;s DPDP Act for storing phone numbers</li>
        </ul>
        <p className="mt-6 text-body">See <Link href="/architecture" className={link}>how the real product will work</Link>.</p>
      </Section>

      <section>
        <h2 className="text-title font-semibold">Sources</h2>
        <ul className="mt-3 space-y-1 text-small">
          {sources.map(([label, href]) => (
            <li key={href}><a href={href} className={link} target="_blank" rel="noreferrer">{label}</a></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
