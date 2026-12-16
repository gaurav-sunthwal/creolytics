"use client";

import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Loaded, PageHeader, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { analystService } from "@/lib/services/analyst";

const CHANNELS = { dm: "Instagram DM", email: "Email", whatsapp: "WhatsApp" };

/** Outreach templates and guidelines: read-only, written by the admin. */
export function Guide({ part }: { part: "templates" | "guidelines" }) {
  const query = useQuery({ queryKey: ["guide"], queryFn: analystService.guide });
  return (
    <>
      <PageHeader title={part === "templates" ? "Outreach templates" : "Guidelines"}>
        {part === "templates" ? "Use these so every creator gets the same first message." : "How to approach creators, what counts as consent, and the quality rules."}
      </PageHeader>
      <Loaded query={query}>
        {(g) => part === "templates" ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {g.templates.length ? g.templates.map((t, i) => (
              <Panel key={i} title={t.title} note={CHANNELS[t.channel]} actions={<Button size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(t.body).then(() => toast.success("Copied"))}><Copy /> Copy</Button>}>
                <p className="p-5 pt-1 text-small whitespace-pre-wrap text-body">{t.body}</p>
              </Panel>
            )) : <p className="text-body">The admin hasn&apos;t written any templates yet.</p>}
          </div>
        ) : (
          <Panel><div className="max-w-prose p-6 text-body whitespace-pre-wrap">{g.guidelines || "The admin hasn't written the guidelines yet."}</div></Panel>
        )}
      </Loaded>
    </>
  );
}
