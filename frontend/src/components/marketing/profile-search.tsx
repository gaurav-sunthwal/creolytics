"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { PlatformIcon } from "@/components/marketing/platform-icon";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseProfile, PLATFORMS, type Platform } from "@/lib/social";
import { cn } from "@/lib/utils";

const sites = Object.entries(PLATFORMS) as [Platform, (typeof PLATFORMS)[Platform]][];

/** Opens the profile page for a handle or a pasted link. Inside the apps, `base` keeps people on their own look-up page. */
export function ProfileSearch({ base = "/profile", initial = "instagram", examples, section, className }: { base?: string; initial?: Platform; examples?: boolean; /** Opens the result at this part. Only Instagram has the audience part. */ section?: "engagement" | "audience"; className?: string }) {
  const router = useRouter();
  const [platform, setPlatform] = useState<Platform>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const shown = section === "audience" ? sites.filter(([id]) => id === "instagram") : sites;
  return (
    <div className={className}>
      <form
        role="search" noValidate
        className={cn("flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-1.5 in-[.marketing]:rounded-2xl in-[.marketing]:border-border-strong in-[.marketing]:bg-card in-[.marketing]:p-2 transition-shadow focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--ring)_25%,transparent)]", error && "border-destructive!")}
        onSubmit={(e) => {
          e.preventDefault();
          const found = parseProfile(text, platform);
          if (!found || !shown.some(([id]) => id === found.platform)) return setError(`Enter a handle such as ${PLATFORMS[platform].example}, or paste a profile link.`);
          setPlatform(found.platform);
          start(() => router.push(`${base}/${found.platform}/${encodeURIComponent(found.handle)}${section ? `#${section}` : ""}`));
        }}
      >
        <Select value={platform} onValueChange={(v) => { setPlatform(v as Platform); setError(""); }}>
          <SelectTrigger aria-label="Site" className="h-12! border-transparent bg-muted"><SelectValue /></SelectTrigger>
          <SelectContent position="popper">{shown.map(([id, s]) => <SelectItem key={id} value={id}><PlatformIcon platform={id} className="size-4.5" /> {s.label}</SelectItem>)}</SelectContent>
        </Select>
        <input
          aria-label="Handle or profile link" aria-invalid={!!error} aria-describedby={error ? "profile-error" : undefined} placeholder="@handle or link" autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={text} onChange={(e) => { setText(e.target.value); setError(""); }} className="h-12 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground sm:text-lg"
        />
        <Button type="submit" loading={pending} className="h-12 rounded-[10px] px-6 text-base max-sm:w-full">{!pending && <Search />} Look up</Button>
      </form>
      {error ? <p id="profile-error" role="alert" className="mt-2.5 text-small text-destructive">{error}</p> : examples && (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-muted-foreground">
          {base === "/profile" ? "Live public numbers, no sign-up. Try" : "Live public numbers. Try"}
          {/* A lookup costs an API credit, so nothing is loaded before a click. */}
          {shown.map(([id, s]) => <Link key={id} prefetch={false} href={`${base}/${id}/${s.example.slice(1)}${section ? `#${section}` : ""}`} className="focus-ring touch-target inline-flex items-center gap-1.5 rounded font-medium text-foreground underline-offset-4 hover:underline"><PlatformIcon platform={id} className="size-4" /> {s.example}</Link>)}
        </p>
      )}
    </div>
  );
}
