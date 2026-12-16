"use client";

import { useState } from "react";
import { Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { day } from "@/lib/format";
import type { Entry } from "@/types/portal";

const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`), () => toast.error("Couldn't copy. Select the link and copy it."));

/** Makes the one-time link where a creator confirms their own price and audience (docs/logic/creator-link.md). */
export function CreatorLink({ c, make }: { c: Pick<Entry, "id" | "name" | "shared">; make: (id: string) => Promise<{ url: string; expiresAt: number }> }) {
  const [link, setLink] = useState<{ url: string; expiresAt: number }>();
  const create = useAction(make);
  return (
    <div className="space-y-3">
      <p className="text-small text-body">{c.shared ? `They shared their details on ${day(c.shared.at)}. Send a new link to update them.` : "Ask the creator to confirm their price and audience. They don't need an account."}</p>
      {link && (
        <>
          <Input readOnly aria-label="Link for the creator" value={link.url} onFocus={(e) => e.target.select()} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => copy(`Hi ${c.name.split(" ")[0]}, I'm from Creolytics. Small businesses use us to find creators for paid work. Could you confirm your price and audience here, so they see the right numbers? ${link.url}\nIt takes about 2 minutes, works once and is open until ${day(link.expiresAt)}.`, "Message")}><Copy /> Copy message</Button>
            <Button size="sm" variant="outline" onClick={() => copy(link.url, "Link")}><Copy /> Copy link</Button>
          </div>
        </>
      )}
      <Button size="sm" variant={link ? "ghost" : "outline"} loading={create.busy} onClick={() => create.run([c.id], setLink)}><Link2 /> {link ? "Make a new link" : "Create link"}</Button>
      <p className="text-small text-muted-foreground">Send it only to their official account or the email on their profile: whoever opens it can answer for them. A new link stops the old one.</p>
    </div>
  );
}
