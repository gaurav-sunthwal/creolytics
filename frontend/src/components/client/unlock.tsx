"use client";

import { LockOpen, Mail, Phone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { ease } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ClientCreator } from "@/types";

export function UnlockButton({ onClick, busy, className, size = "sm" }: { onClick: () => void; busy?: boolean; className?: string; size?: "sm" | "default" }) {
  return (
    <Button size={size} variant={size === "sm" ? "outline" : "default"} loading={busy} className={cn(size === "sm" && "text-primary", className)} onClick={onClick}>
      {!busy && <LockOpen />} Unlock · 1 credit
    </Button>
  );
}

/** The blurred lines are filler text. Real contact details are not in the page until the creator is unlocked. */
export function Contact({ creator, className }: { creator: Pick<ClientCreator, "unlocked" | "email" | "phone" | "manager">; className?: string }) {
  return (
    <div className={cn("relative text-small", className)}>
      <AnimatePresence mode="wait" initial={false}>
        {creator.unlocked ? (
          <motion.div key="open" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 0.45, ease }} className="space-y-1">
            {creator.manager && <p className="font-medium">Manager: {creator.manager}</p>}
            <p className="flex items-center gap-2 truncate"><Mail className="size-3.5 shrink-0 text-muted-foreground" /> {creator.email || "No email on file"}</p>
            <p className="flex items-center gap-2 font-mono"><Phone className="size-3.5 shrink-0 text-muted-foreground" /> {creator.phone || "No phone on file"}</p>
          </motion.div>
        ) : (
          <motion.div key="locked" exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.2 }} className="space-y-1 text-muted-foreground">
            <span className="sr-only">Contact details are hidden until you unlock this creator.</span>
            <p aria-hidden className="blur-[4px] select-none">collab@hidden.example</p>
            <p aria-hidden className="font-mono blur-[4px] select-none">+91 00000 00000</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
