"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  AtSign, Building2, ClipboardCheck, Handshake, History, Inbox, Layers, LayoutDashboard, Lock, Menu, Settings, UserRoundCheck, UsersRound, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/components/app-provider";
import { Logo } from "@/components/brand";
import { ease } from "@/components/motion";
import { Notifications } from "@/components/notifications";
import { PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { UserMenu } from "@/components/user-menu";
import { roles, site } from "@/config/site";
import { adminService } from "@/lib/services/admin";
import { firebaseAuthService } from "@/lib/services/public";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

const groups: { label: string; items: [string, string, LucideIcon][] }[] = [
  { label: "Admin workspace", items: [["/admin", "Overview", LayoutDashboard], ["/admin/approvals", "Approvals", ClipboardCheck], ["/admin/messages", "Messages", Inbox]] },
  { label: "Creators", items: [["/admin/creators", "Creators", UserRoundCheck], ["/admin/collection", "Collection", Layers], ["/admin/lookup", "Look up", AtSign]] },
  { label: "People", items: [["/admin/clients", "Clients", Building2], ["/admin/collaborations", "Collaborations", Handshake], ["/admin/analysts", "Analysts", UsersRound]] },
  { label: "Control", items: [["/admin/audit", "Audit log", History], ["/admin/settings", "Settings", Settings]] },
];
const pages = groups.flatMap((g) => g.items);

function SideNav({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  const pill = useId();
  const session = useSession();
  const signedIn = { enabled: session?.role === role };
  const entries = useQuery({ queryKey: ["entry-queue"], queryFn: adminService.entryQueue, ...signedIn });
  const requests = useQuery({ queryKey: ["request-queue"], queryFn: adminService.requestQueue, ...signedIn });
  const inQueue = (entries.data?.length ?? 0) + (requests.data?.pending.length ?? 0);
  return (
    <div className="min-h-full bg-rail px-3 pb-5">
      <Link href="/" aria-label={`${site.name} home`} className="focus-ring flex h-16 items-center rounded-lg px-3"><Logo className="text-xl" /></Link>
      <nav aria-label={`${roles[role].title} pages`} className="space-y-5 pt-4">
        {groups.map(({ label, items }) => (
          <section key={label}>
            <h2 className="mb-1 px-3 text-small font-normal tracking-normal text-body">{label}</h2>
            {items.map(([href, title, Icon]) => {
              // Look-ups and an analyst's creators have pages below them.
              const active = pathname === href || ((href.endsWith("/lookup") || href.endsWith("/entries")) && pathname.startsWith(`${href}/`));
              return (
                <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                  className={cn("focus-ring touch-target relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-body transition-colors hover:text-foreground", active && "text-foreground")}>
                  {active && <motion.span layoutId={pill} className="absolute inset-0 rounded-xl border bg-card" transition={{ duration: 0.35, ease }} />}
                  <Icon className={cn("relative size-[18px]", active && "text-primary")} strokeWidth={1.75} /><span className="relative">{title}</span>
                  {href === "/admin/approvals" && inQueue > 0 && <span className="relative ml-auto rounded-full bg-primary px-2 py-1 font-mono text-xs leading-none text-white"><span className="sr-only">waiting: </span>{inQueue}</span>}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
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

/** Sidebar, top bar and role check around every app screen. */
export function AppShell({ role, children }: { role: Role; children: React.ReactNode }) {
  const session = useSession();
  useIdleSignOut(session?.role === role);
  const pathname = usePathname();
  const current = pages.find(([href]) => href === pathname) ?? pages.slice(1).find(([href]) => pathname.startsWith(href + "/"));
  const [menu, setMenu] = useState(false);

  return (
    <div className="flex min-h-dvh bg-white">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-rail lg:block print:hidden"><SideNav role={role} /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white/95 px-2 backdrop-blur-md sm:px-6 lg:px-10 print:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setMenu(true)}><Menu /></Button>
          <Link href="/" aria-label={`${site.name} home`} className="focus-ring rounded-lg lg:hidden max-[440px]:[&_span]:text-[0px]"><Logo /></Link>
          <div className="mr-5 hidden shrink-0 items-center gap-3 text-sm lg:flex">
            <span className="text-muted-foreground">Admin workspace</span>
            {current && <><span aria-hidden className="text-border-strong">/</span><span className="font-medium">{current[1]}</span></>}
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {session?.role === role && <Notifications role={role} />}
            {session && session.role !== role ? <Button asChild size="sm" variant="outline"><Link href="/login">Log in</Link></Button> : <UserMenu role={role} />}
          </div>
        </header>
        <main id="content" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8 *:animate-page-in"><Gate role={role}>{children}</Gate></main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-rail">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages for this role</SheetDescription>
          <SideNav role={role} onNavigate={() => setMenu(false)} />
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
