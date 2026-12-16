"use client";

import { useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";
import { CreatorForm, FetchedNumbers } from "@/components/analyst/creator-form";
import { Loaded, PageHeader } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { analystService } from "@/lib/services/analyst";
import { cn } from "@/lib/utils";
import type { Board, Submitted } from "@/types/portal";

const EXAMPLE: Record<string, string> = { instagram: "https://www.instagram.com/name", youtube: "https://www.youtube.com/@name" };

/** Paste a link, and the creator is saved with everything we could fetch. The form below is for checking and adding the rest. */
export function AddCreator() {
  const [platform, setPlatform] = useState("instagram");
  const [last, setLast] = useState<Submitted | null>(null);
  const [dirty, setDirty] = useState(false);
  const query = useQuery({ queryKey: ["analyst-board", platform], queryFn: () => analystService.board(platform), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title="Add creator">Paste a profile link and press Enter. The details fill themselves in and are saved.</PageHeader>
      <Loaded query={query}>
        {(board) => (
          <div className="space-y-5">
            <div className={cn("mx-auto w-full max-w-3xl", !last?.creatorId && "pt-[12vh]")}><PasteBox board={board} platform={platform} setPlatform={setPlatform} last={last} setLast={setLast} dirty={dirty} /></div>
            {last?.creatorId && <Added key={last.creatorId} id={last.creatorId} onDirty={setDirty} />}
          </div>
        )}
      </Loaded>
    </>
  );
}

function PasteBox({ board, platform, setPlatform, last, setLast, dirty }: {
  board: Board; platform: string; setPlatform: (p: string) => void; last: Submitted | null; setLast: (s: Submitted | null) => void; dirty: boolean;
}) {
  const [url, setUrl] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { run, busy } = useAction(analystService.addLink);
  const label = board.platforms.find((p) => p.id === platform)?.label;
  const ok = last?.result === "saved" || last?.result === "review";
  return (
    <section className="rounded-2xl border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Platform" value={platform} options={board.platforms.map((p) => ({ value: p.id, label: p.label }))}
          onChange={(p) => { if (busy) return; setPlatform(p); if (!dirty) setLast(null); input.current?.focus(); }}
        />
        <p className="text-body"><span className="font-mono text-lg font-medium text-foreground">{board.today}</span>{board.target ? ` of ${board.target}` : ""} added today</p>
      </div>
      <form
        className="flex gap-2 max-sm:flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy || dirty || !url.trim()) return;
          input.current?.focus();
          setLast(null);
          run([platform, url.trim()], (r) => {
            setLast(r);
            // A wrong link or an outage keeps the link, so it can be fixed or sent again. Selected, so a paste replaces it.
            if (r.result === "invalid" || r.result === "error") input.current?.select();
            else setUrl("");
          });
        }}
      >
        {/* readOnly, not disabled, while saving: a disabled field would lose the focus. */}
        <Input
          ref={input} autoFocus value={url} readOnly={busy} onChange={(e) => setUrl(e.target.value)} aria-label={`${label} profile link`}
          placeholder={EXAMPLE[platform]} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={300} className="h-12"
        />
        <Button type="submit" loading={busy} disabled={dirty} className="h-12 sm:px-7">Add</Button>
      </form>
      <p role="status" className={cn("mt-3 flex min-h-6 items-center gap-2 text-body", ok && !dirty && "font-medium text-success", ((last && !ok) || dirty) && "text-foreground")}>
        {dirty ? <><CircleAlert className="size-4 shrink-0 text-warning" /> Save or undo your changes below before the next link.</>
          : busy ? <><Loader2 className="size-4 shrink-0 animate-spin" /> Getting this creator&apos;s details</>
          : last ? <>{ok ? <CircleCheck className="size-4 shrink-0" /> : <CircleAlert className="size-4 shrink-0 text-warning" />} {last.message}</>
          : "Press Enter to add."}
      </p>
    </section>
  );
}

function Added({ id, onDirty }: { id: string; onDirty: (dirty: boolean) => void }) {
  const query = useQuery({ queryKey: ["entry", id], queryFn: () => analystService.entry(id) });
  return (
    <Loaded query={query}>
      {(e) => (
        <div className="grid items-start gap-5 xl:grid-cols-[360px_1fr]">
          <div className="xl:sticky xl:top-20"><FetchedNumbers e={e} /></div>
          <CreatorForm e={e} onDirty={onDirty} />
        </div>
      )}
    </Loaded>
  );
}
