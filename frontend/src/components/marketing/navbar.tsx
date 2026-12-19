"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Menu, X } from "lucide-react";
import { NavigationMenu as Nav } from "radix-ui";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/components/app-provider";
import { Logo } from "@/components/brand";
import { features, plainLinks, toolLinks } from "@/components/marketing/links";
import { Photo } from "@/components/marketing/photo";
import { Soon } from "@/components/marketing/soon";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { appRole, roles, site } from "@/config/site";
import { firebaseAuthService } from "@/lib/services/public";

const link = "site-link focus-ring group inline-flex min-h-10 items-center gap-1 rounded-lg px-3.5 whitespace-nowrap text-[15px] font-medium text-body transition-colors hover:text-foreground data-[state=open]:text-foreground";

function FeaturesPanel() {
  return (
    <div className="grid w-[940px] grid-cols-[repeat(3,1fr)_220px] gap-2 p-3">
      {features.map(([group, items]) => (
        <div key={group}>
          <p className="px-3 pt-2 pb-1 text-small text-muted-foreground">{group}</p>
          <ul>
            {items.map(({ title, text, href, soon }) => (
              <li key={title}>
                <Nav.Link asChild>
                  <Link href={href} className="focus-ring block rounded-lg px-3 py-2 transition-colors hover:bg-subtle">
                    <span className="flex items-center gap-2 text-[15px] leading-snug font-medium">{title}{soon && <Soon />}</span><span className="block text-small text-muted-foreground">{text}</span>
                  </Link>
                </Nav.Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <Nav.Link asChild>
        <Link href="/book-demo" className="focus-ring group flex flex-col self-start overflow-hidden rounded-lg bg-subtle">
          <span className="relative block aspect-[4/3]"><Photo name="chai" sizes="220px" decorative /></span>
          <span className="block p-4"><span className="block text-[15px] leading-snug font-medium">See it with your own brief</span><span className="mt-2 block text-small font-medium text-primary group-hover:underline group-hover:underline-offset-4">Book a demo</span></span>
        </Link>
      </Nav.Link>
    </div>
  );
}

function MenuPanel({ items }: { items: typeof toolLinks }) {
  return (
    <ul className="w-[380px] p-2">
      {items.map(({ href, icon: Icon, title, text }) => (
        <li key={title}>
          <Nav.Link asChild>
            <Link href={href} className="focus-ring flex gap-3.5 rounded-lg p-3 transition-colors hover:bg-subtle">
              <Icon className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
              <span><span className="block text-[15px] leading-snug font-medium">{title}</span><span className="block text-small text-muted-foreground">{text}</span></span>
            </Link>
          </Nav.Link>
        </li>
      ))}
    </ul>
  );
}

const PlainLink = ({ href, active, children }: { href: string; active?: boolean; children: React.ReactNode }) => (
  <Nav.Link asChild active={active}><Link href={href} className={`${link} data-active:text-foreground`}>{children}</Link></Nav.Link>
);
/** Pages with a dynamic address don't know their path until the visit, so only this part waits for it. */
const CurrentLink = (props: { href: string; children: React.ReactNode }) => <PlainLink {...props} active={usePathname() === props.href} />;

export function Navbar() {
  const [open, setOpen] = useState(false);
  const session = useSession();
  // Same query as the app's gate: a sign-in kept from another tab sets the role, which flips the buttons below.
  useQuery({ queryKey: ["restore-sign-in"], queryFn: firebaseAuthService.restore, enabled: !!session && session.role !== appRole });
  const signedIn = session?.role === appRole;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md backdrop-saturate-150 print:hidden">
      <a href="#main" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <div className="wrap flex h-[68px] items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" aria-label={`${site.name} home`} className="focus-ring flex min-h-11 items-center justify-self-start rounded-lg"><Logo /></Link>
        <Nav.Root aria-label="Main" delayDuration={80} className="relative hidden lg:block">
          <Nav.List className="flex">
            {([["Features", <FeaturesPanel key="f" />], ["Free tools", <MenuPanel key="t" items={toolLinks} />]] as const).map(([label, panel]) => (
              <Nav.Item key={label}>
                <Nav.Trigger className={link}>{label} <ChevronDown className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden /></Nav.Trigger>
                <Nav.Content className="absolute top-0 left-0 data-[motion=from-end]:animate-in data-[motion=from-end]:fade-in data-[motion=from-end]:slide-in-from-right-8 data-[motion=from-start]:animate-in data-[motion=from-start]:fade-in data-[motion=from-start]:slide-in-from-left-8 data-[motion=to-end]:animate-out data-[motion=to-end]:fade-out data-[motion=to-start]:animate-out data-[motion=to-start]:fade-out">{panel}</Nav.Content>
              </Nav.Item>
            ))}
            {plainLinks.map(([label, href]) => <Nav.Item key={href}><Suspense fallback={<PlainLink href={href}>{label}</PlainLink>}><CurrentLink href={href}>{label}</CurrentLink></Suspense></Nav.Item>)}
          </Nav.List>
          <div className="absolute top-full left-1/2 -translate-x-1/2 pt-3">
            <Nav.Viewport className="text-foreground relative h-(--radix-navigation-menu-viewport-height) w-(--radix-navigation-menu-viewport-width) origin-top overflow-hidden rounded-xl border bg-popover shadow-float transition-[width,height] duration-200 ease-out data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95" />
          </div>
        </Nav.Root>
        <div className="flex items-center gap-2 justify-self-end">
          {signedIn ? (
            <Button asChild className="h-10 px-4.5 max-sm:hidden"><Link href={roles[appRole].path}>Go to dashboard</Link></Button>
          ) : (
            <>
              <Link href="/login" className={`${link} max-sm:hidden`}>Log in</Link>
              <Button asChild className="h-10 px-4.5 max-sm:hidden"><Link href="/signup">Start free</Link></Button>
            </>
          )}
          <Button variant="ghost" size="icon" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu" className="-mr-2.5 lg:hidden" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav id="mobile-menu" aria-label="Main" initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.28, ease }} className="absolute inset-x-0 top-full overflow-hidden border-b bg-background text-foreground lg:hidden">
            {/* Any link closes the menu, including links to a section of the same page. */}
            <div className="wrap max-h-[calc(100dvh-68px)] overflow-y-auto py-4" onClick={(e) => (e.target as Element).closest("a") && setOpen(false)}>
              <ul>
                {plainLinks.map(([label, href]) => <li key={href}><Link href={href} className="focus-ring flex min-h-12 items-center rounded-lg text-lg font-medium">{label}</Link></li>)}
              </ul>
              <p className="mt-3 border-t pt-4 text-small text-muted-foreground">Features</p>
              <ul>{features.flatMap(([, items]) => items).map(({ title, href, soon }) => <li key={title}><Link href={href} className="focus-ring flex min-h-11 items-center gap-2 rounded-lg font-medium">{title}{soon && <Soon />}</Link></li>)}</ul>
              <p className="mt-3 border-t pt-4 text-small text-muted-foreground">Free tools</p>
              <ul>{toolLinks.map(({ href, icon: Icon, title }) => <li key={href}><Link href={href} className="focus-ring flex min-h-12 items-center gap-3 rounded-lg font-medium"><Icon className="size-5 text-primary" strokeWidth={1.75} /> {title}</Link></li>)}</ul>
              {signedIn ? (
                <div className="mt-4 grid border-t pt-5"><Button asChild><Link href={roles[appRole].path}>Go to dashboard</Link></Button></div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-5"><Button asChild variant="outline"><Link href="/login">Log in</Link></Button><Button asChild><Link href="/signup">Start free</Link></Button></div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
