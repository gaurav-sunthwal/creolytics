import Link from "next/link";
import { Logo } from "@/components/brand";
import { footerLinks } from "@/components/marketing/links";
import { site } from "@/config/site";

// Lucide no longer ships brand icons, so these are drawn as simple outlines.
const socials = [
  ["Instagram", <g key="i"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></g>],
  ["LinkedIn", <g key="l"><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 11v5M8 8h.01M12 16v-5M16 16v-3a2 2 0 0 0-4 0" /></g>],
  ["YouTube", <g key="y"><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></g>],
] as const;

export function Footer() {
  return (
    <footer className="border-t print:hidden">
      <div className="wrap py-14">
        <div className="grid gap-x-8 gap-y-10 grid-cols-2 lg:grid-cols-[1.6fr_repeat(4,1fr)]">
          <div className="max-w-xs sm:max-lg:col-span-2">
            <Logo />
            <p className="mt-4 text-body">{site.promise}</p>
            {/* TODO link to the real profiles */}
            <ul className="mt-5 -ml-2.5 flex">
              {socials.map(([name, icon]) => (
                <li key={name}><a href={`https://${name.toLowerCase()}.com`} rel="noreferrer" target="_blank" aria-label={name} className="focus-ring flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{icon}</svg></a></li>
              ))}
            </ul>
          </div>
          {footerLinks.map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <h2 className="text-sm tracking-normal">{title}</h2>
              <ul className="mt-2">{links.map(([label, href]) => <li key={label}><Link href={href} className="focus-ring touch-target inline-flex min-h-9 items-center rounded text-[15px] text-body transition-colors hover:text-foreground">{label}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-6 text-small text-muted-foreground">
          <p>© 2026 {site.name}. Made in India.</p>
          <p>The demo database holds invented creators and brands. Look-ups show real public pages.</p>
        </div>
      </div>
    </footer>
  );
}
