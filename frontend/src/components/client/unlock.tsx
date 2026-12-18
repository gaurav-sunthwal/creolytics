"use client";

import { useEffect, useId, useSyncExternalStore } from "react";
import { Eye, LockOpen, Mail, Phone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { useMe } from "@/components/app-provider";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { getRevealed, hide, reveal, subscribeRevealed } from "@/lib/reveal";
import { creatorService } from "@/lib/services/creators";
import { cn } from "@/lib/utils";
import type { ClientCreator, ContactField } from "@/types";

export function UnlockButton({ onClick, busy, className, size = "sm" }: { onClick: () => void; busy?: boolean; className?: string; size?: "sm" | "default" }) {
  return (
    <Button size={size} variant={size === "sm" ? "outline" : "default"} loading={busy} className={cn(size === "sm" && "text-primary", className)} onClick={onClick}>
      {!busy && <LockOpen />} Unlock · 1 credit
    </Button>
  );
}

/** A View button until it is pressed. Only one value is on screen at a time, so pressing it hides the last one, here or anywhere else. */
export function ContactValue({ creator, field }: { creator: Pick<ClientCreator, "id" | "name" | "contacts">; field: ContactField }) {
  const key = `${useId()}:${creator.id}:${field}`;
  const current = useSyncExternalStore(subscribeRevealed, getRevealed, () => null);
  const me = useMe();
  useEffect(() => () => hide(key), [key]);
  const label = field === "email" ? "email" : "phone number";
  if (!creator.contacts?.includes(field)) return <span className="text-muted-foreground">No {field} on file</span>;
  const shown = current?.key === key ? current : null;
  if (shown?.value)
    return (
      <span role="status" className="min-w-0 break-words">
        {shown.manager && <span className="block font-medium">Manager: {shown.manager}</span>}
        <span className={cn(field === "phone" && "font-mono")}>{shown.value}</span>
      </span>
    );
  return (
    // Waits for the signed-in person, because the watermark needs their name.
    <Button size="sm" variant="outline" aria-label={`View ${creator.name}'s ${label}`} loading={!!shown} disabled={!me} onClick={() => void reveal(key, () => creatorService.contact(creator.id, field)).catch((e: Error) => toast.error(e.message))}>
      {!shown && <Eye />} View
    </Button>
  );
}

/** The blurred lines are filler text. Real contact details are never in the page until someone presses View. */
export function Contact({ creator, className }: { creator: Pick<ClientCreator, "id" | "name" | "unlocked" | "contacts" | "manager">; className?: string }) {
  return (
    <div className={cn("relative text-small", className)}>
      <AnimatePresence mode="wait" initial={false}>
        {creator.unlocked ? (
          <motion.div key="open" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="space-y-1.5">
            {creator.manager && <p className="font-medium">Reach them through their manager</p>}
            <p className="flex min-h-9 items-center gap-2"><Mail aria-hidden className="size-3.5 shrink-0 text-muted-foreground" /> <ContactValue creator={creator} field="email" /></p>
            <p className="flex min-h-9 items-center gap-2"><Phone aria-hidden className="size-3.5 shrink-0 text-muted-foreground" /> <ContactValue creator={creator} field="phone" /></p>
          </motion.div>
        ) : (
          <motion.div key="locked" exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.2 }} className="space-y-1 text-muted-foreground">
            <span className="sr-only">Contact details are hidden until you unlock this creator.</span>
            <p aria-hidden className="blur-[4px] select-none">••••••••@•••••.com</p>
            <p aria-hidden className="font-mono blur-[4px] select-none">+91 ••••• •••••</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
