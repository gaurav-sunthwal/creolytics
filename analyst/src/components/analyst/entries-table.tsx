import Link from "next/link";
import { Lock } from "lucide-react";
import { StatusChip } from "@/components/badges";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ago, num } from "@/lib/format";
import type { Entry } from "@/types/portal";

export function EntriesTable({ rows }: { rows: Entry[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Creator</TableHead><TableHead>Status</TableHead><TableHead>Contacts</TableHead><TableHead className="text-right">Followers</TableHead><TableHead className="text-right">Added</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow key={c.id}>
            <TableCell>
              <Link href={`/analyst/entries/${c.id}`} className="focus-ring block min-h-11 rounded py-1">
                <span className="block font-medium">{c.handle ? `@${c.handle}` : "Untitled draft"}</span>
                <span className="block text-small text-muted-foreground">{[c.name, c.city].filter(Boolean).join(", ")}</span>
              </Link>
            </TableCell>
            <TableCell className="whitespace-normal"><StatusChip status={c.status} />{c.reviewComment && <span className="mt-1.5 block w-56 text-small text-muted-foreground">{c.reviewComment}</span>}</TableCell>
            <TableCell className="font-mono text-small text-muted-foreground">{Object.values(c.contacts).slice(0, 2).join(", ")}</TableCell>
            <TableCell className="text-right font-mono text-small">{c.statsUnavailable ? "—" : num(c.followers)}</TableCell>
            <TableCell className="text-right text-small text-muted-foreground">{ago(c.addedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function LockedNote() {
  return (
    <aside className="flex gap-4 rounded-2xl border bg-card p-5">
      <Lock className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
      <div>
        <h2 className="text-base">What this portal can&apos;t do</h2>
        <p className="mt-1 max-w-prose text-small text-body">
          You see only the creators you added. Contacts are hidden once submitted. There is no search over the database, no export and no delete. Duplicate checks run against every record but only answer yes or no.
        </p>
      </div>
    </aside>
  );
}
