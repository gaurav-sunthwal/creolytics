"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import NumberFlow from "@number-flow/react";
import { motion } from "motion/react";
import {
  AtSign, Coins, LayoutDashboard, ListChecks, Lock, LockOpen, Megaphone, Menu, Search, Send,
  Settings, Sparkles, TriangleAlert, type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useMe, useSession } from "@/components/app-provider";
import { Logo } from "@/components/brand";
import { Notifications } from "@/components/notifications";
import { PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { UserMenu } from "@/components/user-menu";
import { roles, site } from "@/config/site";
import { firebaseAuthService } from "@/lib/services/public";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

type NavItem = { href: string; label: string; icon: LucideIcon };
const nav: NavItem[] = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard },
  { href: "/app/plan", label: "Plan a campaign", icon: Sparkles },
  { href: "/app/discover", label: "Discover", icon: Search },
  { href: "/app/lookup", label: "Look up", icon: AtSign },
  { href: "/app/shortlists", label: "Shortlists", icon: ListChecks },
  { href: "/app/campaigns", label: "Campaigns", icon: Megaphone }, // It needs real creators to answer.
  { href: "/app/requests", label: "List requests", icon: Send },
  { href: "/app/unlocked", label: "Unlocked", icon: LockOpen },
  { href: "/app/billing", label: "Billing", icon: Coins },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

function SideNav({ role, id, onNavigate }: { role: Role; id: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-full flex-col bg-white px-3 pt-4">
      <Link href="/" aria-label={`${site.name} home`} className="focus-ring flex h-12 items-center rounded-lg px-3"><Logo className="text-xl" /></Link>
      <nav aria-label={`${roles[role].title} pages`} className="mt-6 space-y-1">
        {nav.map(({ href, label, icon: Icon }) => {
          // Only look-ups have pages below them.
          const active = pathname === href || (href.endsWith("/lookup") && pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("focus-ring touch-target group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-body transition-colors hover:bg-secondary hover:text-foreground", (href === "/app/requests" || href === "/app/billing") && "mt-5", active && "text-white hover:text-white")}
            >
              {active && <motion.span layoutId={`nav-${id}`} className="absolute inset-0 rounded-xl bg-primary" transition={{ type: "spring", duration: 0.35, bounce: 0.1 }} />}
              <Icon className="relative size-[18px] transition-transform duration-200 group-hover:scale-110" strokeWidth={1.75} /> <span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div aria-hidden className="mt-auto -mx-3 h-36 shrink-0 [@media(max-height:800px)]:hidden bg-[url(/backwaters.svg)] bg-cover bg-center opacity-80 mask-t-from-50% mask-b-from-90%" />
    </div>
  );
}

/** Opens Discover with the typed search, from any client page. */
function TopSearch() {
  const router = useRouter();
  return (
    <form
      role="search" aria-label="Quick search" className="relative w-full min-w-0 max-w-xs max-md:hidden"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const q = String(new FormData(form).get("q")).trim();
        router.push(q ? `/app/discover?q=${encodeURIComponent(q)}` : "/app/discover");
        form.reset();
      }}
    >
      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
      <Input name="q" aria-label="Search creators" placeholder="Search creators" className="h-10 rounded-full bg-subtle pl-9 text-sm md:text-sm" />
    </form>
  );
}

/** Sidebar, top bar and role check around every app screen. */
export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname();
  const current = nav.find(item => item.href === pathname) ?? nav.find(item => item.href !== nav[0].href && pathname.startsWith(item.href + "/"));
  const [menu, setMenu] = useState(false);
  const me = useMe(session?.role === role);
  const client = me?.client;

  return (
    <div className="flex min-h-dvh bg-secondary/30 print:bg-white">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-white lg:block print:hidden"><SideNav role={role} id="side" /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white/95 px-2 backdrop-blur-md sm:px-6 lg:px-9 print:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setMenu(true)}><Menu /></Button>
          <Link href="/" aria-label={`${site.name} home`} className="focus-ring shrink-0 rounded-lg md:mr-3 lg:hidden max-[500px]:[&_span]:text-[0px]"><Logo className="max-[500px]:gap-0" /></Link>
          <div className="mr-5 hidden shrink-0 items-center gap-3 text-sm xl:flex">
            <span className="text-muted-foreground">Client workspace</span>
            {current && <><span aria-hidden className="text-border-strong">/</span><span className="font-medium">{current.label}</span></>}
          </div>
          {role === "client" && <TopSearch />}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {session?.role === "client" && role === "client" && client && (
              <Link href="/app/billing" data-testid="credits" className="focus-ring touch-target flex min-h-8 items-center gap-1.5 rounded-full bg-secondary px-3 text-small font-medium whitespace-nowrap text-primary transition-colors hover:bg-secondary-hover max-[400px]:px-2">
                <Coins className="size-4" /> <NumberFlow value={client.credits} locales="en-IN" /> <span className="max-[359px]:sr-only">credits</span>
              </Link>
            )}
            {session?.role === role && <Notifications role={role} />}
            {session && session.role !== role ? <Button asChild size="sm" variant="outline"><Link href="/login">Log in</Link></Button> : <UserMenu role={role} />}
          </div>
        </header>
        {role === "client" && client && client.status !== "active" && (
          <p role="alert" className="flex items-center gap-2 border-b bg-warning-soft px-4 py-2.5 text-small text-warning sm:px-6">
            <TriangleAlert className="size-4 shrink-0" />
            {client.status === "suspended" ? "Your account is suspended." : "Unlocks are paused while our team reviews recent activity."} Write to us from the <a href={`${site.url}/contact`} className="underline underline-offset-4">contact page</a> for help.
          </p>
        )}
        <main id="content" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8 *:animate-page-in"><Gate role={role}>{children}</Gate></main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-white">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages for this role</SheetDescription>
          <SideNav role={role} id="drawer" onNavigate={() => setMenu(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Gate({ role, children }: { role: Role; children: React.ReactNode }) {
  const session = useSession();
  // A sign-in kept from an earlier visit (or another tab) opens the page without logging in again.
  const restore = useQuery({ queryKey: ["restore-sign-in"], queryFn: firebaseAuthService.restore, enabled: !!session && session.role !== role });
  if (!session) return <PageSkeleton />;
  if (session.role === role) return children;
  if (restore.isPending) return <PageSkeleton />;
  return (
    <div className="mx-auto mt-12 max-w-md rounded-2xl border bg-card p-7">
      <Lock className="mb-4 size-[22px] text-primary" strokeWidth={1.75} />
      <h1 className="text-xl">Log in to continue</h1>
      <p className="mt-2 mb-6 text-body">{restore.error?.message ?? "You're signed out."}</p>
      <Button asChild><Link href="/login">Log in</Link></Button>
    </div>
  );
}
