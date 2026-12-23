"use client";

import { useRef, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Loader2 } from "lucide-react";
import { CreatorForm, FetchedNumbers } from "@/components/analyst/creator-form";
import { Loaded, PageHeader } from "@/components/page";
import { Segmented } from "@/components/segmented";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { linksFrom, MAX_LINKS } from "@/lib/bulk-links";
import { toCsv } from "@/lib/csv";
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
            <div className={cn("mx-auto w-full max-w-3xl space-y-5", !last?.creatorId && "pt-[12vh]")}>
              <PasteBox board={board} platform={platform} setPlatform={setPlatform} last={last} setLast={setLast} dirty={dirty} />
              <BulkAdd platform={platform} />
            </div>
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

type Row = { url: string; platform: string; result: string; message: string };

/** Many links at once, pasted or from a CSV file. Each goes through the same check as a single link, one after another. */
function BulkAdd({ platform }: { platform: string }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const stop = useRef(false);
  const queryClient = useQueryClient();
  const links = linksFrom(text, platform);
  const failed = rows.filter((r) => r.result !== "saved" && r.result !== "review");

  async function start() {
    stop.current = false;
    setRunning(true);
    setRows([]);
    for (const l of links.slice(0, MAX_LINKS)) {
      if (stop.current) break;
      let row: Row;
      try {
        const r = await analystService.addLink(l.platform, l.url);
        row = { ...l, result: r.result, message: r.message };
      } catch (e) {
        row = { ...l, result: "error", message: (e as Error).message };
        if (/limit/i.test(row.message)) stop.current = true;  // The daily limit: every next link would fail the same way.
      }
      setRows((old) => [...old, row]);
    }
    setRunning(false);
    queryClient.invalidateQueries({ queryKey: ["analyst-board"] });
  }

  return (
    <details className="rounded-2xl border bg-card p-5" open={rows.length > 0 || undefined}>
      <summary className="focus-ring cursor-pointer rounded font-medium">Add many at once</summary>
      <p className="mt-2 text-small text-body">Paste links, one per line, or choose a CSV file with links in any column. Up to {MAX_LINKS} at a time; each counts towards today&apos;s limit.</p>
      <label htmlFor="bulk-file" className="mt-3 block text-small font-medium">CSV file</label>
      <input id="bulk-file" type="file" accept=".csv,text/csv,text/plain" disabled={running} className="mt-1 block text-small"
        onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); }} />
      <label htmlFor="bulk-links" className="mt-3 block text-small font-medium">Links</label>
      <Textarea id="bulk-links" rows={5} value={text} readOnly={running} onChange={(e) => setText(e.target.value)} className="mt-1 font-mono text-small"
        placeholder={`${EXAMPLE.instagram}\n${EXAMPLE.youtube}`} spellCheck={false} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {running ? <Button variant="outline" onClick={() => { stop.current = true; }}>Stop after this one</Button>
          : <Button onClick={start} disabled={!links.length}>Add {links.length > MAX_LINKS ? `the first ${MAX_LINKS}` : links.length || ""} {links.length === 1 ? "link" : "links"}</Button>}
        <span role="status" className="text-small text-body">{running ? <><Loader2 className="mr-1 inline size-4 animate-spin" />{rows.length} of {Math.min(links.length, MAX_LINKS)} done</> : rows.length ? `${rows.length - failed.length} added, ${failed.length} not added` : `${links.length} links found`}</span>
      </div>
      {rows.length > 0 && <ul className="mt-4 max-h-80 divide-y overflow-y-auto rounded-xl border text-small">
        {rows.map((r, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-1 p-2.5">
          <span className="font-mono [overflow-wrap:anywhere]">{r.url}</span><span className={r.result === "saved" || r.result === "review" ? "text-success" : "text-foreground"}>{r.message}</span>
        </li>)}
      </ul>}
      {!running && failed.length > 0 && <Button variant="outline" size="sm" className="mt-3" onClick={() => navigator.clipboard.writeText(toCsv([["link", "platform", "result", "reason"], ...failed.map((r) => [r.url, r.platform, r.result, r.message])])).catch(() => undefined)}>Copy the ones not added (CSV)</Button>}
    </details>
  );
}
