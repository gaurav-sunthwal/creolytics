import Link from "next/link";
import { Logo } from "@/components/brand";
import { footerLinks } from "@/components/marketing/links";
import { Button } from "@/components/ui/button";
import { site } from "@/config/site";

export function Footer() {
  return (
    <footer className="border-t print:hidden">
      <div className="wrap py-14">
        <div className="grid gap-x-8 gap-y-10 grid-cols-2 lg:grid-cols-[1.6fr_repeat(4,1fr)]">
          <div className="max-w-xs sm:max-lg:col-span-2">
            <Logo />
            <p className="mt-4 text-body">{site.promise}</p>
            <Button asChild variant="outline" className="mt-5"><Link href="/contact">Contact us</Link></Button>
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
        </div>
      </div>
    </footer>
  );
}
