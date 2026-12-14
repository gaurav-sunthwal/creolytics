"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ago } from "@/lib/format";
import { notificationService } from "@/lib/services/account";
import type { Role } from "@/types";

export function Notifications({ role }: { role: Role }) {
  const { data } = useQuery({ queryKey: ["notifications", role], queryFn: () => notificationService.list(role) });
  const unread = data?.unread ?? 0;
  return (
    <DropdownMenu onOpenChange={(open) => open && unread > 0 && void notificationService.markRead(role)}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}>
          <Bell className="size-[18px]" strokeWidth={1.75} />
          {unread > 0 && <span aria-hidden className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-white">{unread}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1.5rem)] p-1.5">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        {data?.items.length ? (
          data.items.map((n) => (
            <DropdownMenuItem key={n.id} asChild className="py-2.5">
              <Link href={n.href} className="flex-col items-start! gap-0.5!">
                <span className="flex w-full justify-between gap-3 text-sm font-medium"><span className="min-w-0">{n.title}</span><span className="shrink-0 text-xs font-normal text-muted-foreground">{ago(n.at)}</span></span>
                <span className="line-clamp-2 text-small text-muted-foreground">{n.text}</span>
              </Link>
            </DropdownMenuItem>
          ))
        ) : (
          <p className="px-2 py-8 text-center text-small text-muted-foreground">Nothing new. Decisions and updates show up here.</p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
