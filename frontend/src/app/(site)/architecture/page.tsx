import type { Metadata } from "next";
import { ArrowDown, ArrowRight, Check, CreditCard, Database, Globe, RefreshCw, Server } from "lucide-react";
import Link from "next/link";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Architecture", robots: { index: false } };

const path = [
  { icon: Globe, title: "Next.js frontend", text: "The analyst, client, creator and admin screens. Hosted on Vercel." },
  { icon: Server, title: "API on Render", text: "Handles sign-in, checks role, credits and rate limits, then writes the audit log. Masks contacts before they leave the server." },
  { icon: Database, title: "Neon Postgres", text: "All records, with row-level security so each role reads only its own rows. Pictures and backups go to Cloudflare R2." },
];
const services = [
  { icon: RefreshCw, title: "Instagram data fetch service", text: "Fills in followers, posts, reel views and engagement. The official Graph API covers business and creator accounts for free. context.dev covers the rest." },
  { icon: CreditCard, title: "Razorpay payments", text: "A brand pays for a plan by card, UPI or netbanking. The server checks every payment with Razorpay before adding the plan's credits. Automatic monthly renewal isn't set up yet." },
];

const security = [
  ["Role-based access", "Analysts, clients and admins each get only the screens and actions they need."],
  ["Row-level security", "The database itself refuses rows a user doesn't own, even if the API has a bug."],
  ["Encrypted contact data", "Emails and phone numbers are stored encrypted and decrypted only after an unlock."],
  ["Admin approvals", "An admin decides on every list request and every unclear creator record."],
  ["No bulk export", "There is no endpoint that returns the full database, for any role."],
  ["Rate limits", "Caps on searches and unlocks per account slow down anyone copying records."],
  ["Audit logs", "Every unlock, approval and edit is stored with who did it and when."],
  ["Watermarking", "The viewer's name, number and user ID over every contact list make a leaked screenshot traceable."],
];

function Node({ icon: Icon, title, text }: (typeof path)[number]) {
  return (
    <div className="flex-1 rounded-2xl border bg-card p-7">
      <Icon className="size-[22px] text-primary" strokeWidth={1.75} />
      <h2 className="mt-3 text-lg font-semibold">{title}</h2>
      <p className="mt-1.5 text-body">{text}</p>
    </div>
  );
}

export default function Page() {
  return (
    <div className="wrap space-y-16 py-14 lg:space-y-24 lg:py-20">
      <section>
        <h1 className="max-w-3xl text-display">How {site.name} works</h1>
        <p className="mt-3 max-w-2xl text-lg leading-[1.55] text-body">
          Every screen reads live records through one server. Nothing is kept in your browser except your sign-in.
        </p>

        <div className="mt-10 flex flex-col items-stretch gap-3 lg:flex-row">
          {path.map((n, i) => (
            <div key={n.title} className="contents">
              {i > 0 && <><ArrowDown className="mx-auto size-6 shrink-0 text-primary lg:hidden" aria-hidden /><ArrowRight className="hidden size-6 shrink-0 self-center text-primary lg:block" aria-hidden /></>}
              <Node {...n} />
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-2xl bg-subtle p-4 sm:p-6">
          <p className="mb-4 flex items-center gap-2 font-medium">
            <ArrowDown className="size-5" aria-hidden /> The API also calls two outside services and saves the results in Neon
          </p>
          <div className="flex flex-col gap-3 md:flex-row">{services.map((n) => <Node key={n.title} {...n} />)}</div>
        </div>
        <p className="mt-4 max-w-prose text-sm text-muted-foreground">
          Still to settle: scraping can breach Instagram&apos;s terms, and storing creators&apos; phone numbers falls under India&apos;s data protection law (DPDP Act). Both need a legal review and recorded consent.
        </p>
      </section>

      <section>
        <h2 className="text-h2">Security</h2>
        <ul className="mt-6 grid gap-x-12 gap-y-5 md:grid-cols-2">
          {security.map(([title, text]) => (
            <li key={title} className="flex gap-3">
              <Check className="mt-1 size-5 shrink-0 text-primary" />
              <div><h3 className="text-lg">{title}</h3><p className="text-body">{text}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-h2">Running costs</h2>
        <p className="mt-3 max-w-prose text-body">
          At 15,000 creators and 1,000 visitors a day, every tool fits a free plan until clients start paying.{" "}
          <Link href="/costs" className="text-primary underline underline-offset-4">See the full breakdown</Link>
        </p>
      </section>
    </div>
  );
}
