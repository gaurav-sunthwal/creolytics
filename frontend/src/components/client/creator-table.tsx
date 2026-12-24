"use client";

import type { ExampleListing } from "@/lib/discover-demo";
import { Avatar } from "@/components/avatar";
import { QualityBadge, Rising } from "@/components/badges";
import { CreatorCard } from "@/components/client/creator-card";
import { UnlockButton } from "@/components/client/unlock";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { num, pct, rate, typicalViews } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClientCreator } from "@/types";

type Props = {
  creators: ClientCreator[];
  example?: ExampleListing;
  onOpen: (creatorId: string) => void;
  onUnlock: (creatorId: string) => void;
  unlockingId?: string;
  selected?: string[];
  onSelect?: (ids: string[]) => void;
  actions?: (creator: ClientCreator) => React.ReactNode;
  /** For people found on a site, who have no price here and nothing to unlock. Says whose numbers are still being read. */
  found?: (creatorId: string) => "reading" | "read" | "unread";
};

const figure = "text-right font-mono text-small";
// Left out of narrow tables. The profile still shows them.
const extra = "@max-[63rem]:hidden";

/** Creator rows as a client sees them. Contact details open in the profile, so the table stays easy to scan. */
function Rows({ example, creators, onOpen, onUnlock, unlockingId, selected, onSelect, actions, found }: Props) {
  const wait = (id: string, value: React.ReactNode) => found?.(id) === "reading" ? <Skeleton className="ml-auto h-4 w-12" /> : value;
  const all = creators.length > 0 && creators.every((c) => selected?.includes(c.id));
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {selected && onSelect && (
            <TableHead className="w-10">
              {creators.length > 0 && <Checkbox label="Select every creator on this page" checked={all} onChange={() => {
                const ids = creators.map((c) => c.id);
                onSelect(all ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
              }} />}
            </TableHead>
          )}
          <TableHead className="w-[35%]">Creator</TableHead>
          <TableHead className="text-right">Followers</TableHead>
          <TableHead className="text-right" title="Median views of recent videos">Median views</TableHead>
          <TableHead className="text-right">Engagement</TableHead>
          <TableHead className={cn("text-right", extra)}>Score</TableHead>
          {!found && <TableHead className="text-right">Per video</TableHead>}
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {(example ? [example, ...creators] : creators).map((c) => (
          <TableRow key={c.id} data-testid="creator-row" data-state={selected?.includes(c.id) ? "selected" : undefined} className="bg-card data-[state=selected]:bg-secondary/50">
            {selected && onSelect && (
              <TableCell>{!("example" in c) && <Checkbox label={`Select ${c.name}`} checked={selected.includes(c.id)} onChange={() => onSelect(selected.includes(c.id) ? selected.filter((id) => id !== c.id) : [...selected, c.id])} />}</TableCell>
            )}
            <TableCell>
              <button onClick={() => onOpen(c.id)} className="focus-ring group flex min-h-11 w-full min-w-32 items-center [contain:inline-size] gap-3 rounded-lg text-left">
                <Avatar name={c.name} src={c.avatar} />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium group-hover:text-primary"><span className="truncate">{c.name}</span> {!("example" in c) && !!c.also?.length && <span className="text-xs text-primary">IG + YouTube</span>} {c.isRising && <span title="Rising: growing fast"><Rising compact /></span>}</span>
                  <span className="block truncate text-small text-muted-foreground">{[c.category, c.city, c.handle].filter(Boolean).join(" / ")}</span>
                </span>
              </button>
            </TableCell>
            <TableCell className={figure}>{found && !c.followers ? wait(c.id, "—") : num(c.followers)}</TableCell>
            <TableCell className={figure}>{wait(c.id, typicalViews(c))}</TableCell>
            <TableCell className={figure}>{wait(c.id, pct(c.engagementRate))}</TableCell>
            <TableCell className={cn("text-right", extra)}>{wait(c.id, <QualityBadge score={c.qualityScore} />)}</TableCell>
            {!found && <TableCell className={figure}>{rate(c)}</TableCell>}
            <TableCell className="w-px">
              <span className="flex items-center justify-end gap-1">
                {found ? <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}>View profile</Button> : "example" in c ? <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}>View sample</Button> : c.unlocked
                  ? <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}>View contact</Button>
                  : <UnlockButton busy={unlockingId === c.id} onClick={() => onUnlock(c.id)} />}
                {!("example" in c) && actions?.(c)}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A table where every number fits, and cards on phones and tablets. */
export function CreatorTable(props: Props) {
  const { creators, onOpen, onUnlock, unlockingId, actions } = props;
  return (
    <div className="@container">
      <div className="@max-[57rem]:hidden"><Rows {...props} /></div>
      <div className="grid gap-3 bg-subtle p-3 @min-[40rem]:grid-cols-2 @min-[57rem]:hidden">
        {props.example && <CreatorCard creator={props.example} onOpen={onOpen} onUnlock={onUnlock} />}
        {creators.map((c) => <CreatorCard key={c.id} creator={c} onOpen={onOpen} onUnlock={onUnlock} busy={unlockingId === c.id} found={props.found?.(c.id)}>{props.selected && props.onSelect ? (
          <Checkbox label={`Select ${c.name}`} checked={props.selected.includes(c.id)} onChange={() => {
            const ids = props.selected ?? [];
            props.onSelect?.(ids.includes(c.id) ? ids.filter(id => id !== c.id) : [...ids, c.id]);
          }} />
        ) : actions?.(c)}</CreatorCard>)}
      </div>
    </div>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="-m-2 flex cursor-pointer p-2 pointer-coarse:-m-3 pointer-coarse:p-3">
      <span className="sr-only">{label}</span>
      <input type="checkbox" checked={checked} onChange={onChange} className="focus-ring size-4 cursor-pointer rounded accent-primary pointer-coarse:size-5" />
    </label>
  );
}
