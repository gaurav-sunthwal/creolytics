"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Search } from "lucide-react";
import { PlatformIcon } from "@/components/marketing/platform-icon";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { linkedinProfileUrl, parseProfile, PLATFORMS, type Platform } from "@/lib/social";
import { cn } from "@/lib/utils";

type Choice = Platform | "linkedin";
const sites = Object.entries(PLATFORMS) as [Platform, (typeof PLATFORMS)[Platform]][];

/** Opens the profile page for a handle or a pasted link. Inside the apps, `base` keeps people on their own look-up page. */
export function ProfileSearch({ base = "/profile", initial = "instagram", selection, examples, section, className }: {
  base?: string;
  initial?: Platform;
  selection?: { value: Choice; onChange: (value: Choice) => void; compact?: boolean };
  examples?: boolean;
  /** Opens the result at this part. Only Instagram has the audience part. */
  section?: "engagement" | "audience";
  className?: string;
}) {
  const router = useRouter();
  const [localPlatform, setLocalPlatform] = useState<Platform>(initial);
  const platform = selection?.value ?? localPlatform;
  const linkedIn = platform === "linkedin";
  // In the dashboard the four connected buttons are the platform picker.
  const compact = selection?.compact;
  function setPlatform(value: Choice) {
    if (selection) selection.onChange(value);
    else if (value !== "linkedin") setLocalPlatform(value);
  }
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState<Choice>();
  const error = invalid === platform && (linkedIn
    ? "Enter a LinkedIn username or a profile link that includes /in/."
    : `Enter a handle such as ${PLATFORMS[platform].example}, or paste a profile link.`);
  const [pending, start] = useTransition();
  const shown = section === "audience" ? sites.filter(([id]) => id === "instagram") : sites;
  return (
    <div className={className}>
      <form
        role="search" aria-label="Profile lookup" noValidate
        className={cn("flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-1.5 in-[.marketing]:rounded-2xl in-[.marketing]:border-border-strong in-[.marketing]:bg-card in-[.marketing]:p-2 transition-shadow focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--ring)_25%,transparent)]", compact && "flex-nowrap gap-1 rounded-full p-1 text-foreground focus-within:ring-3 focus-within:ring-white/50", error && "border-destructive!")}
        onSubmit={(e) => {
          e.preventDefault();
          if (linkedIn) {
            const url = linkedinProfileUrl(text);
            if (!url) return setInvalid(platform);
            window.open(url, "_blank", "noopener,noreferrer");
            return;
          }
          const found = parseProfile(text, platform);
          if (!found || !shown.some(([id]) => id === found.platform)) return setInvalid(platform);
          setPlatform(found.platform);
          start(() => router.push(`${base}/${found.platform}/${encodeURIComponent(found.handle)}${section ? `#${section}` : ""}`));
        }}
      >
        {!compact && <Select value={platform} onValueChange={(v) => { setPlatform(v as Choice); setInvalid(undefined); }}>
          <SelectTrigger aria-label="Site" className="h-12! border-transparent bg-muted"><SelectValue /></SelectTrigger>
          <SelectContent position="popper">
            {shown.map(([id, s]) => <SelectItem key={id} value={id}><PlatformIcon platform={id} className="size-4.5" /> {s.label}</SelectItem>)}
            {selection && <SelectItem value="linkedin"><ExternalLink className="size-4.5" /> LinkedIn</SelectItem>}
          </SelectContent>
        </Select>}
        <input
          aria-label="Handle or profile link" aria-invalid={!!error} aria-describedby={error ? "profile-error" : undefined} placeholder="@handle or link" autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={text} onChange={(e) => {
            const value = e.target.value;
            setText(value);
            setInvalid(undefined);
            if (selection && value.includes("/")) {
              const found = parseProfile(value, linkedIn ? "instagram" : platform);
              if (found) setPlatform(found.platform);
              else if (linkedinProfileUrl(value)) setPlatform("linkedin");
            }
          }} className={cn("h-12 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground sm:text-lg", compact && "h-11 pl-4 sm:text-base")}
        />
        <Button type="submit" loading={pending} className={compact ? "gap-1.5 px-4 text-sm" : "h-12 rounded-[10px] px-6 text-base max-sm:w-full"}>
          {linkedIn ? <>{compact ? "Open" : "Open LinkedIn"} <ExternalLink /></> : <>{!pending && <Search />} Look up</>}
        </Button>
      </form>
      {error ? <p id="profile-error" role="alert" className={cn("mt-2.5 text-small text-destructive", compact && "text-[#ffcec7]")}>{error}</p> : compact ? (
        <p aria-live="polite" className="mt-2.5 text-small text-white/80">
          {linkedIn ? "Opens LinkedIn in a new tab. No metrics available." : `Check ${PLATFORMS[platform].label} metrics without using credits.`}
        </p>
      ) : linkedIn ? (
        <p className="mt-2.5 text-small text-body">Opens the profile on LinkedIn in a new tab. LinkedIn metrics are unavailable in Creolytics.</p>
      ) : examples && (
        <p className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-muted-foreground">
          {base === "/profile" ? "Live public numbers, no sign-up. Try" : "Live public numbers. Try"}
          {/* A lookup costs an API credit, so nothing is loaded before a click. */}
          {shown.map(([id, s]) => <Link key={id} prefetch={false} href={`${base}/${id}/${s.example.slice(1)}${section ? `#${section}` : ""}`} className="focus-ring touch-target inline-flex items-center gap-1.5 rounded font-medium text-foreground underline-offset-4 hover:underline"><PlatformIcon platform={id} className="size-4" /> {s.example}</Link>)}
        </p>
      )}
    </div>
  );
}
