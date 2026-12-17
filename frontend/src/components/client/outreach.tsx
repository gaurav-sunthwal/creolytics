"use client";

import { useState } from "react";
import { Copy, Mail, MessageCircle, PenLine } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { creatorService } from "@/lib/services/creators";
import { outreachMessage, readProduct, saveProduct, trackedLink, type Product } from "@/lib/outreach";
import type { ClientCreator } from "@/types";

export function WriteToCreator({ creator, company }: { creator: ClientCreator; company: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}><PenLine /> Write to them</Button>
      {open && <MessageDialog creator={creator} company={company} onClose={() => setOpen(false)} />}
    </>
  );
}

function MessageDialog({ creator, company, onClose }: { creator: ClientCreator; company: string; onClose: () => void }) {
  const [product, setProduct] = useState(readProduct);
  const [edited, setEdited] = useState<string>();
  const link = trackedLink(product.link, creator.handle, creator.platform);
  const text = edited ?? outreachMessage({ name: creator.name, company, product, category: creator.category, platform: creator.platform, link, manager: creator.manager });
  const set = (patch: Partial<Product>) => { const next = { ...product, ...patch }; setProduct(next); saveProduct(next); };
  const copy = (value: string, what: string) => navigator.clipboard.writeText(value).then(() => toast.success(`${what} copied`), () => toast.error("Couldn't copy. Select the text and copy it."));
  // The address is asked for only when it is used, and recorded like every other view.
  const email = useAction(() => creatorService.contact(creator.id, "email"));
  const phone = useAction(() => creatorService.contact(creator.id, "phone"));
  const writeEmail = () => email.run([], ({ value }) => { window.location.href = `mailto:${value}?subject=${encodeURIComponent(`Working with ${company}`)}&body=${encodeURIComponent(text)}`; });
  const writeWhatsApp = () => {
    const tab = window.open("", "_blank"); // Opened before the request: browsers block a tab that opens later.
    if (!tab) return void toast.error("Your browser blocked the WhatsApp tab. Allow pop-ups for this site and try again.");
    tab.opener = null;
    // Saved numbers are Indian mobiles, with or without +91.
    phone.run([], ({ value }) => { tab.location.href = `https://wa.me/91${value.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(text)}`; }, () => tab.close());
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto *:min-w-0 sm:max-w-xl!">
        <DialogHeader><DialogTitle>Write to {creator.name}</DialogTitle><DialogDescription>Fill in your product once. We write the message, and you send it yourself.</DialogDescription></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="p-name" label="What you make"><Input id="p-name" maxLength={120} placeholder="an app to split bills" value={product.name} onChange={(e) => set({ name: e.target.value })} /></Field>
          <Field id="p-offer" label="What you offer"><Input id="p-offer" maxLength={120} placeholder="₹8,000, or a free product" value={product.offer} onChange={(e) => set({ offer: e.target.value })} /></Field>
          <Field id="p-link" label="App or website link" className="sm:col-span-2" error={product.link.trim() && !link ? "Enter a full link, such as play.google.com/store/apps/..." : undefined}>
            <Input id="p-link" inputMode="url" maxLength={500} placeholder="https://play.google.com/store/apps/details?id=" value={product.link} onChange={(e) => set({ link: e.target.value })} />
          </Field>
        </div>
        {link && (
          <div className="flex items-center gap-3 rounded-lg bg-subtle p-4">
            <div className="min-w-0 flex-1"><p className="text-sm font-medium">This creator&apos;s own link</p><p className="truncate text-small text-muted-foreground">{link}</p><p className="mt-1 text-small text-body">{link.includes("play.google.com") ? "Play Console" : "Google Analytics"} will show how many people they sent you.</p></div>
            <Button size="icon" variant="outline" aria-label="Copy the link" title="Copy the link" onClick={() => copy(link, "Link")}><Copy /></Button>
          </div>
        )}
        <Field id="p-text" label="Message" hint={edited === undefined ? undefined : "You changed this message, so the boxes above no longer update it."}><Textarea id="p-text" rows={12} value={text} onChange={(e) => setEdited(e.target.value)} /></Field>
        <div className="flex flex-wrap justify-end gap-2">
          {edited !== undefined && <Button variant="ghost" onClick={() => setEdited(undefined)}>Start again</Button>}
          {creator.contacts?.includes("phone") && <Button variant="outline" loading={phone.busy} onClick={writeWhatsApp}><MessageCircle /> WhatsApp</Button>}
          {creator.contacts?.includes("email") && <Button variant="outline" loading={email.busy} onClick={writeEmail}><Mail /> Email</Button>}
          <Button onClick={() => copy(text, "Message")}><Copy /> Copy message</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
