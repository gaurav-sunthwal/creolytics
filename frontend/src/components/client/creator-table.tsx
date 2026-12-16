"use client";

import { Avatar } from "@/components/avatar";
import { AudienceChip, QualityBadge, Rising } from "@/components/badges";
import { CreatorCard } from "@/components/client/creator-card";
import { UnlockButton } from "@/components/client/unlock";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ago, num, pct, rate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClientCreator } from "@/types";

type Props = {
  creators: ClientCreator[];
  onOpen: (creatorId: string) => void;
  onUnlock: (creatorId: string) => void;
  unlockingId?: string;
  selected?: string[];
  onSelect?: (ids: string[]) => void;
  actions?: (creator: ClientCreator) => React.ReactNode;
};

const figure = "text-right font-mono text-small";
// Left out of narrow tables. The profile still shows them.
const extra = "@max-4xl:hidden";

/** Creator rows as a client sees them. Contact details open in the profile, so the table stays easy to scan. */
function Rows({ creators, onOpen, onUnlock, unlockingId, selected, onSelect, actions }: Props) {
  const all = creators.length > 0 && creators.every((c) => selected?.includes(c.id));
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {selected && onSelect && (
            <TableHead className="w-10">
              <Checkbox label="Select every creator on this page" checked={all} onChange={() => {
                const ids = creators.map((c) => c.id);
                onSelect(all ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]);
              }} />
            </TableHead>
          )}
          <TableHead>Creator</TableHead>
          <TableHead className={extra}>Category</TableHead>
          <TableHead className="text-right @max-3xl:hidden">Followers</TableHead>
          <TableHead className={cn("text-right", extra)}>Views</TableHead>
          <TableHead className={cn("text-right", extra)}>Eng.</TableHead>
          <TableHead className="text-right">Score</TableHead>
          <TableHead className={extra}>Audience</TableHead>
          <TableHead className="text-right">Per video</TableHead>
          <TableHead className={extra}>Updated</TableHead>
          <TableHead className="sticky right-0 bg-card"><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {creators.map((c) => (
          <TableRow key={c.id} data-testid="creator-row" data-state={selected?.includes(c.id) ? "selected" : undefined} className="bg-card data-[state=selected]:bg-secondary/50">
            {selected && onSelect && (
              <TableCell><Checkbox label={`Select ${c.name}`} checked={selected.includes(c.id)} onChange={() => onSelect(selected.includes(c.id) ? selected.filter((id) => id !== c.id) : [...selected, c.id])} /></TableCell>
            )}
            <TableCell>
              <button onClick={() => onOpen(c.id)} className="focus-ring group flex min-h-11 items-center gap-3 rounded-lg text-left">
                <Avatar name={c.name} src={c.avatar} />
                <span>
                  <span className="flex items-center gap-2 font-medium group-hover:text-primary">{c.name} {c.isRising && <span title="Rising: growing fast"><Rising compact /></span>}</span>
                  <span className="block text-small text-muted-foreground"><span className="hidden @max-4xl:inline">{c.category}, </span>{c.unlocked ? c.handle : c.city}</span>
                </span>
              </button>
            </TableCell>
            <TableCell className={extra}>{c.category}</TableCell>
            <TableCell className={cn(figure, "@max-3xl:hidden")}>{num(c.followers)}</TableCell>
            <TableCell className={cn(figure, extra)}>{num(c.avgReelViews)}</TableCell>
            <TableCell className={cn(figure, extra)}>{pct(c.engagementRate)}</TableCell>
            <TableCell className="text-right"><QualityBadge score={c.qualityScore} /></TableCell>
            <TableCell className={extra}>{c.audience ? <AudienceChip short audience={c.audience} /> : <span className="text-small text-muted-foreground">{c.fakeFollowerPct === null ? "Not checked" : `${pct(c.fakeFollowerPct)} fake`}</span>}</TableCell>
            <TableCell className={figure}>{rate(c)}</TableCell>
            <TableCell className={cn("text-small text-muted-foreground", extra)}>{ago(c.lastVerifiedAt)}</TableCell>
            <TableCell className="sticky right-0 bg-inherit pl-4 before:absolute before:inset-y-0 before:-left-5 before:w-5 before:bg-inherit before:[mask-image:linear-gradient(to_right,transparent,black)]">
              <span className="flex items-center justify-end gap-1">
                {c.unlocked
                  ? <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}>View contact</Button>
                  : <UnlockButton busy={unlockingId === c.id} onClick={() => onUnlock(c.id)} />}
                {actions?.(c)}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** A table where there is room for one, and cards on a phone. */
export function CreatorTable(props: Props) {
  const { creators, onOpen, onUnlock, unlockingId, actions } = props;
  return (
    <>
      <div className="max-sm:hidden"><Rows {...props} /></div>
      <div className="space-y-3 bg-subtle p-3 sm:hidden">
        {creators.map((c) => <CreatorCard key={c.id} creator={c} onOpen={onOpen} onUnlock={onUnlock} busy={unlockingId === c.id}>{actions?.(c)}</CreatorCard>)}
      </div>
    </>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="-m-2 flex cursor-pointer p-2">
      <span className="sr-only">{label}</span>
      <input type="checkbox" checked={checked} onChange={onChange} className="focus-ring size-4 cursor-pointer rounded accent-primary" />
    </label>
  );
}
