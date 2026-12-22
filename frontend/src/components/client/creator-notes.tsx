"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

export type Note = { tags: string[]; owner: string; rating: number | null; fields: Record<string, string>; note: string; updatedBy: string; updatedAt: string | null };

/** The brand's own record of a creator. Only their team sees it. */
export function CreatorNotes({ creatorId }: { creatorId: string }) {
  const q = useQuery({ queryKey: ["notes", creatorId], queryFn: () => api<Note>(`/creators/${creatorId}/notes`) });
  if (!q.data) return null;
  return <NoteForm key={q.data.updatedAt ?? "new"} creatorId={creatorId} note={q.data} />;
}

function NoteForm({ creatorId, note }: { creatorId: string; note: Note }) {
  const [f, setF] = useState({ ...note, tags: note.tags.join(", "), fields: Object.entries(note.fields).map(([k, v]) => `${k}: ${v}`).join("\n") });
  const save = useAction(() => api<Note>(`/creators/${creatorId}/notes`, { method: "PUT", json: {
    tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean), owner: f.owner, rating: f.rating, note: f.note,
    fields: Object.fromEntries(f.fields.split("\n").map((l) => l.split(":")).filter((p) => p.length > 1 && p[0].trim()).map(([k, ...v]) => [k.trim(), v.join(":").trim()])),
  } }), () => "Notes saved");
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="text-lg">Your team&apos;s notes</h3>
      <div className="grid gap-3 @xl:grid-cols-3">
        <label className="grid gap-1 text-small">Tags, separated by commas<Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="diwali, fast replies" /></label>
        <label className="grid gap-1 text-small">Looked after by<Input value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} placeholder="Name" /></label>
        <label className="grid gap-1 text-small">Rating
          <select className="focus-ring h-10 rounded-lg border bg-card px-2 text-sm" value={f.rating ?? ""} onChange={(e) => setF({ ...f, rating: e.target.value ? Number(e.target.value) : null })}>
            <option value="">No rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} of 5</option>)}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-small">Note<Textarea rows={3} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <label className="grid gap-1 text-small">Your own fields, one per line as name: value<Textarea rows={2} value={f.fields} onChange={(e) => setF({ ...f, fields: e.target.value })} placeholder="Agency: none" /></label>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{note.updatedAt ? `Last changed by ${note.updatedBy || "your team"}` : "Only your team sees these."}</span>
        <Button size="sm" loading={save.busy} onClick={() => save.run([])}>Save notes</Button>
      </div>
    </section>
  );
}

type Claim = { text: string; posts: string[] };
type Reading = { summary: Claim[]; style: Claim[]; fit: Claim[]; postsRead: number; at: string };

/** An AI reading of an unlocked creator's captions. Every sentence links to the posts behind it. */
export function ProfileReading({ creatorId }: { creatorId: string }) {
  const read = useMutation({ mutationFn: () => api<Reading>(`/creators/${creatorId}/reading`, { method: "POST" }) });
  const r = read.data;
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg">AI reading of their posts</h3>
        {!r && <Button size="sm" variant="outline" loading={read.isPending} onClick={() => read.mutate()}>Read their posts</Button>}
      </div>
      {read.error && <p role="alert" className="text-small text-destructive">{read.error.message}</p>}
      {r && <>
        {([["What they post", r.summary], ["How they post", r.style], ["What would suit them", r.fit]] as const).map(([t, claims]) => claims.length > 0 && (
          <div key={t}><h4 className="text-small font-medium">{t}</h4><ul className="mt-1 space-y-1 text-sm">{claims.map((c) => (
            <li key={c.text}>{c.text} {c.posts.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-xs text-primary underline">post {i + 1}</a>)}</li>
          ))}</ul></div>
        ))}
        <p className="text-xs text-muted-foreground">From the captions of {r.postsRead} recent posts. Claims without a matching post were left out. Kept for 30 days.</p>
      </>}
    </section>
  );
}
