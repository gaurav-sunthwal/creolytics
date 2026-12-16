"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import NumberFlow from "@number-flow/react";
import { motion } from "motion/react";
import {
  AtSign, BookOpen, Building2, ClipboardCheck, Coins, Handshake, History, Layers, LayoutDashboard, ListChecks, Lock, LockOpen, Menu, PencilLine, ScrollText, Search, Send,
  Settings, TriangleAlert, UserPlus, UserRoundCheck, UsersRound, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/components/app-provider";
import { apiEnabled, getMe } from "@/lib/api";
import mark from "@/assets/logo-mark.png";
import { Logo } from "@/components/brand";
import { Notifications } from "@/components/notifications";
import { PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { UserMenu } from "@/components/user-menu";
import { demoUsers, site } from "@/config/site";
import { setRole } from "@/lib/db";
import { firebaseEnabled } from "@/lib/firebase";
import { adminService } from "@/lib/services/admin";
import { firebaseAuthService } from "@/lib/services/public";
import { DEMO_CLIENT_ID } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Role, State } from "@/types";

type NavItem = { href: string; label: string; icon: LucideIcon; count?: (s: State) => number };
const nav: Record<Role, NavItem[]> = {
  client: [
    { href: "/app", label: "Dashboard", icon: LayoutDashboard },
    { href: "/app/discover", label: "Discover", icon: Search },
    { href: "/app/lookup", label: "Look up", icon: AtSign },
    { href: "/app/shortlists", label: "Shortlists", icon: ListChecks },
    { href: "/app/requests", label: "List requests", icon: Send },
    { href: "/app/unlocked", label: "Unlocked", icon: LockOpen },
    { href: "/app/billing", label: "Billing", icon: Coins },
    { href: "/app/settings", label: "Settings", icon: Settings },
  ],
  analyst: [
    { href: "/analyst", label: "Home", icon: LayoutDashboard },
    { href: "/analyst/add", label: "Add creator", icon: UserPlus },
    { href: "/analyst/entries", label: "My creators", icon: ScrollText },
    { href: "/analyst/changes", label: "Needs changes", icon: PencilLine },
    { href: "/analyst/leads", label: "Leads", icon: ListChecks },
    { href: "/analyst/templates", label: "Outreach templates", icon: Send },
    { href: "/analyst/guidelines", label: "Guidelines", icon: BookOpen },
  ],
  admin: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/approvals", label: "Approvals", icon: ClipboardCheck, count: (s) => [...s.requests, ...s.creators].filter((x) => x.status === "pending").length },
    { href: "/admin/collection", label: "Collection", icon: Layers },
    { href: "/admin/creators", label: "Creators", icon: UserRoundCheck },
    { href: "/admin/lookup", label: "Look up", icon: AtSign },
    { href: "/admin/clients", label: "Clients", icon: Building2 },
    ...(apiEnabled ? [{ href: "/admin/collaborations", label: "Collaborations", icon: Handshake }] : []),
    { href: "/admin/analysts", label: "Analysts", icon: UsersRound },
    { href: "/admin/audit", label: "Audit log", icon: History },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ],
};

function SideNav({ role, id, onNavigate }: { role: Role; id: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const session = useSession();
  // With the API, the number waiting comes from the same queues Approvals shows, not from the demo data.
  const waiting = { enabled: apiEnabled && role === "admin" && session?.role === role };
  const entries = useQuery({ queryKey: ["entry-queue"], queryFn: adminService.entryQueue, ...waiting });
  const requests = useQuery({ queryKey: ["request-queue"], queryFn: adminService.requestQueue, ...waiting });
  const real = (entries.data?.length ?? 0) + (requests.data?.pending.length ?? 0);
  return (
    <div className="flex h-full flex-col p-3">
      <Link href="/" aria-label={`${site.name} home`} className="focus-ring flex h-11 items-center rounded-lg px-2.5"><Logo /></Link>
      <p className="text-eyebrow mt-4 mb-2 px-2.5 text-muted-foreground">{demoUsers[role].title} workspace</p>
      <nav aria-label={`${demoUsers[role].title} pages`} className="space-y-0.5">
        {nav[role].map(({ href, label, icon: Icon, count }) => {
          // Look-ups and an analyst's creators have pages below them.
          const active = pathname === href || ((href.endsWith("/lookup") || href.endsWith("/entries")) && pathname.startsWith(`${href}/`));
          const n = session?.role === role && count && (apiEnabled ? real : count(session.data));
          return (
            <Link
              key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("focus-ring touch-target group relative flex min-h-10 items-center gap-3 rounded-full px-3 text-sm font-medium text-body transition-colors hover:bg-card hover:text-foreground", active && "text-primary hover:text-primary")}
            >
              {active && <motion.span layoutId={`nav-${id}`} className="absolute inset-0 rounded-full border bg-card shadow-[0_1px_2px_rgba(20,24,22,0.06)]" transition={{ type: "spring", duration: 0.35, bounce: 0.1 }} />}
              <Icon className="relative size-[18px] transition-transform duration-200 group-hover:scale-110" strokeWidth={1.75} /> <span className="relative">{label}</span>
              {!!n && <span className="relative ml-auto rounded-full bg-warning-soft px-2 py-1 font-mono text-xs leading-none text-warning"><span className="sr-only">waiting: </span>{n}</span>}
            </Link>
          );
        })}
      </nav>
      {!apiEnabled && (
        <div className="frame-brand mt-auto flex items-end gap-3 overflow-hidden rounded-2xl p-3.5 pb-0">
          <p className="pb-3.5 text-xs leading-relaxed text-body">Sample data, kept in this browser. Only look-ups are live.</p>
          <Image src={mark} alt="" className="h-14 w-auto shrink-0 origin-bottom hover:animate-nod" />
        </div>
      )}
    </div>
  );
}

/** Opens Discover with the typed search, from any client page. */
function TopSearch() {
  const router = useRouter();
  return (
    <form
      role="search" aria-label="Quick search" className="relative w-full max-w-sm max-md:hidden"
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
        await (firebaseEnabled ? firebaseAuthService.signOut() : setRole(null));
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
  useIdleSignOut(role !== "client" && session?.role === role);
  const [menu, setMenu] = useState(false);
  const me = useQuery({ queryKey: ["me"], queryFn: getMe, enabled: apiEnabled && role === "client" && session?.role === role });
  const client = apiEnabled ? me.data?.client : session?.data.clients.find((c) => c.id === DEMO_CLIENT_ID);

  return (
    <div className="flex min-h-dvh bg-background">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-subtle lg:block print:hidden"><SideNav role={role} id="side" /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-6 print:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setMenu(true)}><Menu /></Button>
          <Link href="/" aria-label={`${site.name} home`} className="focus-ring rounded-lg lg:hidden max-[400px]:[&_span]:text-[0px]"><Logo /></Link>
          {role === "client" && <TopSearch />}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {session?.role === "client" && role === "client" && client && (
              <Link href="/app/billing" data-testid="credits" className="focus-ring touch-target flex min-h-8 items-center gap-1.5 rounded-full bg-secondary px-3 text-small font-medium whitespace-nowrap text-primary transition-colors hover:bg-secondary-hover">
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
            {client.status === "suspended" ? "Your account is suspended." : "Unlocks are paused while our team reviews recent activity."} Write to {site.supportEmail} for help.
          </p>
        )}
        <main id="content" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10 *:animate-page-in"><Gate role={role}>{children}</Gate></main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 gap-0 bg-subtle">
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
  const user = demoUsers[role];
  // A sign-in kept from an earlier visit (or another tab) opens the page without logging in again.
  const restore = useQuery({ queryKey: ["restore-sign-in"], queryFn: firebaseAuthService.restore, enabled: firebaseEnabled && !!session && session.role !== role });
  if (!session) return <PageSkeleton />;
  if (session.role === role) return children;
  if (firebaseEnabled) {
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
  return (
    <div className="mx-auto mt-12 max-w-md rounded-2xl border bg-card p-7">
      <Lock className="mb-4 size-[22px] text-primary" strokeWidth={1.75} />
      <h1 className="text-xl">This page is for the {user.title.toLowerCase()} role</h1>
      <p className="mt-2 mb-6 text-body">
        {session.role ? `You're signed in as ${demoUsers[session.role].name}, whose role can't open it.` : "Sign in to open it."}
      </p>
      <Button onClick={() => { setRole(role); toast.success(`Signed in as ${user.name}`); }}>Continue as {user.name}</Button>
    </div>
  );
}
