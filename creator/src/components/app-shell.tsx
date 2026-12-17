"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { Bell, ChartNoAxesColumn, ChevronDown, Handshake, House, LogOut, Megaphone, Menu, Settings, UserRound } from "lucide-react";
import { useSession } from "@/components/app-provider";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/brand";
import { Empty, PageSkeleton } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { ago } from "@/lib/format";
import { useHome } from "@/lib/home";
import { signOut } from "@/lib/session";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/home", label: "Home", icon: House },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/deals", label: "My deals", icon: Handshake },
  { href: "/profile", label: "My profile", icon: UserRound },
  { href: "/report", label: "My report", icon: ChartNoAxesColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-full flex-col bg-white px-3 pt-4">
      <Link href="/home" aria-label="Home" onClick={onNavigate} className="focus-ring flex h-12 items-center rounded-lg px-3"><Logo className="text-xl" /></Link>
      <nav aria-label="Pages" className="mt-6 space-y-1">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn("focus-ring touch-target flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-body transition-colors hover:bg-secondary hover:text-foreground", href === "/profile" && "mt-5", active && "bg-primary text-white hover:bg-primary hover:text-white")}>
              <Icon className="size-[18px]" strokeWidth={1.75} /> {label}
            </Link>
          );
        })}
      </nav>
      <div aria-hidden className="mt-auto -mx-3 h-36 shrink-0 [@media(max-height:800px)]:hidden bg-[url(/backwaters.svg)] bg-cover bg-center opacity-80 mask-t-from-50% mask-b-from-90%" />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const current = nav.find(item => item.href === pathname) ?? nav.find(item => item.href !== nav[0].href && pathname.startsWith(item.href + "/"));
  const [menu, setMenu] = useState(false);
  const { data: me } = useSession();
  return (
    <div className="flex min-h-dvh bg-secondary/30 print:bg-white">
      <a href="#content" className="sr-only z-50 rounded-lg bg-dark px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh w-64 shrink-0 overflow-y-auto border-r bg-white lg:block print:hidden"><SideNav /></aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-white/95 px-2 backdrop-blur-md sm:px-6 lg:px-9 print:hidden">
          <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden" onClick={() => setMenu(true)}><Menu /></Button>
          <Link href="/home" aria-label="Home" className="focus-ring rounded-lg lg:hidden"><Logo /></Link>
          <div className="mr-5 hidden shrink-0 items-center gap-3 text-sm lg:flex">
            <span className="text-muted-foreground">Creator workspace</span>
            {current && <><span aria-hidden className="text-border-strong">/</span><span className="font-medium">{current.label}</span></>}
          </div>
          {me && <div className="ml-auto flex items-center gap-1 sm:gap-2"><Notifications /><UserMenu /></div>}
        </header>
        <main id="content" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8"><Gate>{children}</Gate></main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-72 gap-0 overflow-y-auto bg-white">
          <SheetTitle className="sr-only">Menu</SheetTitle><SheetDescription className="sr-only">Pages</SheetDescription>
          <SideNav onNavigate={() => setMenu(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Gate({ children }: { children: React.ReactNode }) {
  const session = useSession();
  if (session.data) return children;
  if (session.isPending) return <PageSkeleton />;
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border bg-card">
      <Empty title="Log in to continue" action={session.error ? <Button variant="outline" loading={session.isFetching} onClick={() => session.refetch()}>Try again</Button> : <Button asChild><Link href="/login">Log in</Link></Button>}>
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
