"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Bell, BookOpen, ChartNoAxesColumn, ChevronDown, Handshake, House, LogOut, Megaphone, Menu, MessageCircle, Settings, UserRound } from "lucide-react";
import { useSession } from "@/components/app-provider";
import { ChatDock } from "./chat-dock";
import { ChatDrafts } from "./chat-drafts";
import { Avatar } from "@/components/avatar";
import { Channel } from "@/components/badges";
import { Logo } from "@/components/brand";
import { ease } from "@/components/motion";
import { Empty, PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { ago } from "@/lib/format";
import { useHome } from "@/lib/home";
import type { Platform } from "@/lib/platform";
import { signOut } from "@/lib/session";
import { cn } from "@/lib/utils";

// Labels changed, paths kept: old links and bookmarks still open the same pages.
const nav = [
  { href: "/home", label: "Overview", icon: House, daily: true },
  { href: "/messages", label: "Messages", icon: MessageCircle, daily: true },
  { href: "/deals", label: "Deals", icon: Handshake, daily: true },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone, daily: true },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/media-kit", label: "Media kit", icon: BookOpen },
  { href: "/report", label: "Analytics", icon: ChartNoAxesColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];
const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const pill = useId();
  const { data: me } = useSession();
  const { data: home } = useHome(!!me);
  const channels = home ? (Object.entries(home.platforms) as [Platform, { state: string; handle: string }][]).filter(([, x]) => x.handle && x.state !== "connect") : [];
  return (
    <div className="flex min-h-full flex-col px-3 pb-4">
      <Link href="/home" aria-label="Overview" onClick={onNavigate} className="focus-ring flex h-16 items-center rounded-lg px-3"><Logo className="text-xl" /></Link>
      <p className="mt-4 px-3 text-small text-body">Creator workspace</p>
      <nav aria-label="Pages" className="mt-1">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}
              className={cn("focus-ring touch-target relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-body transition-colors hover:text-foreground", href === "/profile" && "mt-5", active && "text-foreground")}>
              {active && <motion.span layoutId={pill} className="absolute inset-0 rounded-xl border bg-card" transition={{ duration: 0.35, ease }} />}
              <Icon className={cn("relative size-[18px]", active && "text-primary")} strokeWidth={1.75} /><span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
      {channels.length > 0 && (
        <div className="mt-auto rounded-xl border bg-white p-3">
          <p className="text-xs font-medium text-muted-foreground">Your channels</p>
          <ul className="mt-2 space-y-1.5">{channels.map(([p, x]) => <li key={p} className="flex min-w-0"><Channel platform={p} handle={x.handle} /></li>)}</ul>
        </div>
      )}
    </div>
  );
}

/** Phones: daily work one tap away, everything else under More. */
function BottomNav({ onMore }: { onMore: () => void }) {
  const pathname = usePathname();
  const inMore = !nav.some((n) => n.daily && isActive(pathname, n.href));
  const item = "focus-ring flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium text-body";
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden print:hidden">
      {nav.filter((n) => n.daily).map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn(item, active && "text-primary")}><Icon className="size-5" strokeWidth={active ? 2 : 1.75} />{label}</Link>;
      })}
      <button type="button" onClick={onMore} aria-haspopup="dialog" className={cn(item, inMore && "text-primary")}><Menu className="size-5" strokeWidth={inMore ? 2 : 1.75} />More</button>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const messages = pathname === "/messages";
  const current = nav.find((item) => isActive(pathname, item.href));
  const [menu, setMenu] = useState(false);
  const { data: me } = useSession();
  return (
    <ChatDrafts key={me?.uid ?? "guest"}><div className="flex min-h-dvh bg-white print:bg-white">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-rail lg:block print:hidden"><SideNav /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-10 print:hidden">
          <Link href="/home" aria-label="Overview" className="focus-ring rounded-lg lg:hidden"><Logo className="max-[360px]:text-[0px]" /></Link>
          <p className="hidden text-sm font-medium lg:block">{current?.label}</p>
          {me && <div className="ml-auto flex items-center gap-1 sm:gap-2">{!messages && <ChatDock key={pathname} />}<Notifications /><UserMenu /></div>}
        </header>
        <main id="content" className={cn("mx-auto w-full flex-1", messages ? "max-w-[1320px] sm:p-4 xl:p-6" : "max-w-[1200px] px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-9 lg:pb-12")}><Gate>{children}</Gate></main>
      </div>
      {me && <BottomNav onMore={() => setMenu(true)} />}
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-rail">
          <SheetTitle className="sr-only">Menu</SheetTitle><SheetDescription className="sr-only">All pages</SheetDescription>
          <SideNav onNavigate={() => setMenu(false)} />
        </SheetContent>
      </Sheet>
    </div></ChatDrafts>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const session = useSession();
  if (session.data) return children;
  if (session.isPending) return <PageSkeleton />;
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border bg-card">
      <Empty title="Log in to continue" action={session.error ? <Button variant="outline" loading={session.isFetching} onClick={() => session.refetch()}>Try again</Button> : <Button asChild><Link href={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>Log in</Link></Button>}>
        {session.error?.message ?? "You're signed out."}
      </Empty>
    </div>
  );
}

function UserMenu() {
  const router = useRouter();
  const queries = useQueryClient();
  const { data: me } = useSession();
  const { data: home } = useHome(!!me);
  const name = home?.name || me?.name || me?.email || "Your account";
  const logOut = async () => {
    router.push("/login");
    await signOut();
    queries.clear();
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Account menu" className="focus-ring flex min-h-11 items-center gap-2 rounded-lg px-1.5 transition-colors hover:bg-subtle data-[state=open]:bg-subtle">
        <Avatar name={name} className="size-8" />
        <span className="max-w-36 truncate text-small font-medium max-sm:hidden">{name}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 p-1.5">
        {(home?.handle || me?.email) && <DropdownMenuLabel className="truncate">{home?.handle ? `@${home.handle}` : me?.email}</DropdownMenuLabel>}
        <DropdownMenuItem className="py-2" onSelect={() => void logOut()}><LogOut /> Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type News = { items: { id: string; at: number; title: string; text: string; href: string }[]; unread: number };

function Notifications() {
  const queries = useQueryClient();
  const { data } = useQuery({ queryKey: ["notifications"], queryFn: () => api<News>("/notifications"), refetchInterval: 60_000 });
  const unread = data?.unread ?? 0;
  const read = () => void api("/notifications/read", { method: "POST" }).then(() => queries.setQueryData<News>(["notifications"], (d) => d && { ...d, unread: 0 }), () => undefined);
  return (
    <DropdownMenu onOpenChange={(open) => open && unread > 0 && read()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}>
          <Bell className="size-[18px]" strokeWidth={1.75} />
          {unread > 0 && <span aria-hidden className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-white">{unread}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1.5rem)] p-1.5">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        {data?.items.length ? data.items.map((n) => (
          <DropdownMenuItem key={n.id} asChild className="py-2.5">
            <Link href={n.href} className="flex-col items-start! gap-0.5!">
              <span className="flex w-full justify-between gap-3 text-sm font-medium"><span className="min-w-0">{n.title}</span><span className="shrink-0 text-xs font-normal text-muted-foreground">{ago(n.at)}</span></span>
              <span className="line-clamp-2 text-small text-muted-foreground">{n.text}</span>
            </Link>
          </DropdownMenuItem>
        )) : <p className="px-2 py-8 text-center text-small text-muted-foreground">Nothing new. Offers and replies show up here.</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
