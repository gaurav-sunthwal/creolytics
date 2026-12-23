"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { full } from "@/lib/format";

import {
  AtSign, ChartColumn, Coins, MessageCircle, LayoutDashboard, ListChecks, Lock, LockOpen, Megaphone, Menu, Search, Send,
  Settings, Sparkles, TriangleAlert, type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useMe, useSession } from "@/components/app-provider";
import { ChatDock } from "./client/chat-dock";
import { ChatDrafts } from "./client/chat-drafts";
import { Logo } from "@/components/brand";
import { ease } from "@/components/motion";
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

const groups: { label: string; items: [string, string, LucideIcon][] }[] = [
  { label: "Client workspace", items: [["/app", "Dashboard", LayoutDashboard], ["/app/messages", "Messages", MessageCircle]] },
  { label: "Creators", items: [
    ["/app/discover", "Discover", Search],
    ["/app/lookup", "Look up a profile", AtSign],
    ["/app/unlocked", "Unlocked creators", LockOpen],
  ] },
  { label: "Campaigns", items: [
    ["/app/plan", "Plan a campaign", Sparkles],
    ["/app/shortlists", "Shortlists", ListChecks],
    ["/app/requests", "List requests", Send],
    ["/app/campaigns", "Campaigns", Megaphone],
    ["/app/insights", "Reports and trends", ChartColumn],
  ] },
  { label: "Account", items: [
    ["/app/billing", "Billing", Coins],
    ["/app/settings", "Settings", Settings],
  ] },
];

function SideNav({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname();
  const pill = useId();
  return (
    <div className="min-h-full bg-rail px-3 pb-5">
      <Link href="/app" onClick={onNavigate} aria-label={`${site.name} dashboard`} className="focus-ring flex h-16 items-center rounded-lg px-3"><Logo className="text-xl" /></Link>
      <nav aria-label={`${roles[role].title} pages`} className="space-y-5 pt-4">
        {groups.map(({ label, items }) => (
          <section key={label}>
            <h2 className="mb-1 px-3 text-small font-normal tracking-normal text-body">{label}</h2>
            {items.map(([href, title, Icon]) => {
              const active = pathname === href || (href === "/app/lookup" && pathname.startsWith(href + "/"));
              return <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
                className={cn("focus-ring touch-target relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-body transition-colors hover:text-foreground", active && "text-foreground")}>
                {active && <motion.span layoutId={pill} className="absolute inset-0 rounded-xl border bg-card" transition={{ duration: 0.35, ease }} />}
                <Icon className={cn("relative size-[18px]", active && "text-primary")} strokeWidth={1.75} /><span className="relative">{title}</span>
              </Link>;
            })}
          </section>
        ))}
      </nav>
    </div>
  );
}

/** Opens Discover with the typed search, from any client page. */
function TopSearch() {
  const router = useRouter();
  return (
    <form
      role="search" aria-label="Quick search" className="relative w-full min-w-0 max-w-sm max-md:hidden"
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
  const [menu, setMenu] = useState(false);
  const me = useMe(session?.role === role);
  const client = me?.client;
  const messaging = pathname === "/app/messages";
  const localSearch = messaging || ["/app/discover", "/app/unlocked"].includes(pathname) || pathname.startsWith("/app/lookup");

  return (
    <ChatDrafts key={me?.uid ?? "guest"}><div className="flex min-h-dvh bg-white print:bg-white">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-rail lg:block print:hidden"><SideNav role={role} /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white/95 px-2 backdrop-blur-md sm:px-6 lg:px-10 print:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setMenu(true)}><Menu /></Button>
          <Link href="/app" aria-label={`${site.name} dashboard`} className="focus-ring shrink-0 rounded-lg md:mr-3 lg:hidden max-[500px]:[&_span]:text-[0px]"><Logo className="max-[500px]:gap-0" /></Link>
          {role === "client" && (localSearch ?
            <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-sm text-body lg:flex">
              <Link href="/app" className="focus-ring hover:underline">Dashboard</Link>
              <span aria-hidden className="text-muted-foreground">/</span>
              <span className="font-medium text-foreground">{messaging ? "Messages" : "Creators"}</span>
            </nav> : <TopSearch />)}
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {session?.role === "client" && role === "client" && client && (
              <Link href="/app/billing" data-testid="credits" className="focus-ring touch-target flex min-h-8 items-center gap-1.5 rounded-full bg-secondary px-3 text-small font-medium whitespace-nowrap text-primary transition-colors hover:bg-secondary-hover max-[400px]:px-2">
                <Coins className="size-4" /> {full(client.credits)} <span className="max-[359px]:sr-only">credits</span>
              </Link>
            )}
            {session?.role === "client" && <ChatDock />}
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
        <main id="content" className={cn("mx-auto w-full max-w-[1320px] flex-1", messaging ? "sm:p-4 xl:p-6" : "px-4 py-6 sm:px-6 lg:px-10 lg:py-8")}><Gate role={role}>{children}</Gate></main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-rail">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Pages for this role</SheetDescription>
          <SideNav role={role} onNavigate={() => setMenu(false)} />
        </SheetContent>
      </Sheet>
    </div></ChatDrafts>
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
      <Button asChild><Link href={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>Log in</Link></Button>
    </div>
  );
}
