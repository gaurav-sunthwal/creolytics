"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  BookOpen, LayoutDashboard, ListChecks, Menu, PencilLine, ScrollText, Send,
  UserPlus, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/components/app-provider";
import { Logo } from "@/components/brand";
import { Notifications } from "@/components/notifications";
import { PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { UserMenu } from "@/components/user-menu";
import { roles, site } from "@/config/site";
import { firebaseAuthService } from "@/lib/services/public";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

type NavItem = { href: string; label: string; icon: LucideIcon };
const nav: NavItem[] = [
  { href: "/analyst", label: "Home", icon: LayoutDashboard },
  { href: "/analyst/add", label: "Add creator", icon: UserPlus },
  { href: "/analyst/entries", label: "My creators", icon: ScrollText },
  { href: "/analyst/changes", label: "Needs changes", icon: PencilLine },
  { href: "/analyst/leads", label: "Leads", icon: ListChecks },
  { href: "/analyst/templates", label: "Outreach templates", icon: Send },
  { href: "/analyst/guidelines", label: "Guidelines", icon: BookOpen },
];

function SideNav({ role, id, onNavigate }: { role: Role; id: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-full flex-col bg-white px-3 pt-4">
      <Link href="/" aria-label={`${site.name} home`} className="focus-ring flex h-12 items-center rounded-lg px-3"><Logo className="text-xl" /></Link>
      <nav aria-label={`${roles[role].title} pages`} className="mt-6 space-y-1">
        {nav.map(({ href, label, icon: Icon }) => {
          // Look-ups and an analyst's creators have pages below them.
          const active = pathname === href || ((href.endsWith("/lookup") || href.endsWith("/entries")) && pathname.startsWith(`${href}/`));
          return (
            <Link
              key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("focus-ring touch-target group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-body transition-colors hover:bg-secondary hover:text-foreground", href === "/analyst/leads" && "mt-5", active && "text-white hover:text-white")}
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

const IDLE_MS = 30 * 60_000;

/** Staff are signed out after 30 minutes without input. The API enforces the same limit, so this only makes it visible. */
function useIdleSignOut(active: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await firebaseAuthService.signOut();
        toast.info("Signed out after 30 minutes without activity.");
        router.push("/login");
      }, IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll", "pointermove"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)); };
  }, [active, router]);
}

/** Sidebar and top bar around every app screen. Anyone signed out goes to the login page instead. */
export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const router = useRouter();
  const session = useSession();
  const signedIn = session?.role === role;
  useIdleSignOut(signedIn);
  // A sign-in kept from an earlier visit (or another tab) opens the page without logging in again.
  const restore = useQuery({ queryKey: ["restore-sign-in"], queryFn: firebaseAuthService.restore, enabled: !!session && !signedIn });
  const signedOut = !!session && !signedIn && !restore.isPending;
  const problem = restore.error?.message;
  useEffect(() => {
    if (!signedOut) return;
    if (problem) toast.error(problem, { id: "restore-sign-in" });
    router.replace("/login");
  }, [signedOut, problem, router]);
  const pathname = usePathname();
  const current = nav.find(item => item.href === pathname) ?? nav.find(item => item.href !== nav[0].href && pathname.startsWith(item.href + "/"));
  const [menu, setMenu] = useState(false);

  if (!signedIn) return <main className="mx-auto w-full max-w-md px-5 py-24"><PageSkeleton /></main>;
  return (
    <div className="flex min-h-dvh bg-secondary/30 print:bg-white">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-white lg:block print:hidden"><SideNav role={role} id="side" /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white/95 px-2 backdrop-blur-md sm:px-6 lg:px-9 print:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setMenu(true)}><Menu /></Button>
          <Link href="/" aria-label={`${site.name} home`} className="focus-ring rounded-lg lg:hidden max-[440px]:[&_span]:text-[0px]"><Logo /></Link>
          <div className="mr-5 hidden shrink-0 items-center gap-3 text-sm lg:flex">
            <span className="text-muted-foreground">Analyst workspace</span>
            {current && <><span aria-hidden className="text-border-strong">/</span><span className="font-medium">{current.label}</span></>}
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {session?.role === role && <Notifications role={role} />}
            <UserMenu role={role} />
          </div>
        </header>
        <main id="content" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8 *:animate-page-in">{children}</main>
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
