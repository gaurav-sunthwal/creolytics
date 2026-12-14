"use client";

import { useRouter } from "next/navigation";
import { Check, ChevronDown, LogOut, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/avatar";
import { useSession } from "@/components/app-provider";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { demoUsers } from "@/config/site";
import { useQuery } from "@tanstack/react-query";
import { apiEnabled, getMe } from "@/lib/api";
import { reset, setRole } from "@/lib/db";
import { firebaseEnabled } from "@/lib/firebase";
import { firebaseAuthService } from "@/lib/services/public";
import { DEMO_CLIENT_ID } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

export function resetDemo() {
  reset();
  toast.success("Demo data reset", { description: "Everything is back to its starting state." });
}

export function UserMenu({ role }: { role: Role }) {
  const router = useRouter();
  const session = useSession();
  const user = demoUsers[role];
  // A client can rename the company in Settings.
  const me = useQuery({ queryKey: ["me"], queryFn: getMe, enabled: apiEnabled });
  const name = apiEnabled
    ? (role === "client" ? me.data?.client?.company : me.data?.name) || me.data?.email || user.title
    : (role === "client" && session?.data.clients.find((c) => c.id === DEMO_CLIENT_ID)?.company) || user.name;
  const logOut = async () => {
    if (firebaseEnabled) await firebaseAuthService.signOut();
    else setRole(null);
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
        {!firebaseEnabled && (
          <>
            <DropdownMenuLabel>Switch demo role</DropdownMenuLabel>
            {(Object.keys(demoUsers) as Role[]).map((r) => (
              <DropdownMenuItem
                key={r} className="py-2"
                onSelect={() => {
                  if (r === role) return;
                  setRole(r);
                  router.push(demoUsers[r].path);
                  toast.success(`Signed in as ${demoUsers[r].name}`);
                }}
              >
                <span className="flex-1"><span className="block text-sm">{demoUsers[r].title}</span><span className="block text-xs text-muted-foreground">{demoUsers[r].name}</span></span>
                <Check className={cn(r !== role && "invisible")} />
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="py-2" onSelect={resetDemo}><RotateCcw /> Reset demo data</DropdownMenuItem>
          </>
        )}
        <DropdownMenuItem className="py-2" onSelect={() => void logOut()}><LogOut /> Log out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
