import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/components/marketing/cta";
import { toolLinks } from "@/components/marketing/links";
import { PageHero } from "@/components/marketing/page-hero";

export const metadata: Metadata = { title: "Free tools", description: "Free Instagram tools for Indian brands: reel rate calculator in rupees, engagement calculator and fake follower check.", alternates: { canonical: "/free-tools" } };

export default function Page() {
  return (
    <>
      <div className="wrap pt-10 pb-14 lg:pt-12 lg:pb-20">
        <PageHero title="Free tools for creator campaigns">Check a price, a profile or an audience before you reply to that DM. No account needed.</PageHero>
        <ul className="mt-12 grid gap-5 md:grid-cols-3">
          {toolLinks.map(({ href, icon: Icon, title, text }) => (
            <li key={href}>
              <Link href={href} className="focus-ring group flex h-full flex-col rounded-2xl border bg-card p-7 transition-colors hover:border-primary">
                <Icon className="size-7 text-primary" strokeWidth={1.5} /><h2 className="mt-8 text-xl group-hover:text-primary">{title}</h2><p className="mt-2 mb-8 text-body">{text}</p><span className="mt-auto font-medium text-primary">Open tool</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Cta />
    </>
  );
}
