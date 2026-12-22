"use client";

import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Settings, Coins } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { roles } from "@/config/site";
import { useQuery } from "@tanstack/react-query";
import { getMe } from "@/lib/api";
import { firebaseAuthService } from "@/lib/services/public";
import type { Role } from "@/types";

export function UserMenu({ role }: { role: Role }) {
  const router = useRouter();
  const user = roles[role];
  // A client can rename the company in Settings.
  const me = useQuery({ queryKey: ["me"], queryFn: getMe });
  const name = (role === "client" ? me.data?.client?.company : me.data?.name) || me.data?.email || user.title;
  const logOut = async () => {
    await firebaseAuthService.signOut();
    router.push("/login");
    toast.success("Logged out");
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Account menu" className="focus-ring flex min-h-11 items-center gap-2 rounded-lg px-1.5 transition-colors hover:bg-subtle data-[state=open]:bg-subtle">
        <Avatar name={name} className="size-8" />
        <span className="text-left leading-tight max-sm:hidden">
          <span className="block max-w-36 truncate text-small font-medium">{name}</span>
          <span className="block text-xs text-muted-foreground">{user.title}</span>
        </span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        {role === "client" && <>
          <DropdownMenuItem className="py-2" onSelect={() => router.push("/app/settings")}><Settings /> Account and team</DropdownMenuItem>
          <DropdownMenuItem className="py-2" onSelect={() => router.push("/app/billing")}><Coins /> Billing and credits</DropdownMenuItem>
        </>}
        <DropdownMenuItem className="py-2" onSelect={() => void logOut()}><LogOut /> Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
