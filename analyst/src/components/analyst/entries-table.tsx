import Link from "next/link";
import { Lock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { StatusChip } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LiveHandle } from "@/components/live-handle";
import { ago, inr, num } from "@/lib/format";
import type { Creator } from "@/types";

export function EntriesTable({ rows }: { rows: Creator[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Creator</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Followers</TableHead>
          <TableHead className="text-right">Per reel</TableHead><TableHead className="text-right">Added</TableHead><TableHead><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow key={c.id}>
            <TableCell><span className="flex min-h-11 items-center gap-3"><Avatar name={c.name} /><span><span className="block font-medium">{c.name}</span><span className="block text-small text-muted-foreground"><LiveHandle creator={c} base="/analyst/lookup" /></span></span></span></TableCell>
            <TableCell className="whitespace-normal">
              <StatusChip status={c.status} />
              {c.reviewComment && <span className="mt-1.5 block w-56 text-small text-muted-foreground">{c.reviewComment}</span>}
            </TableCell>
            <TableCell className="text-right font-mono text-small">{num(c.followers)}</TableCell>
            <TableCell className="text-right font-mono text-small">{inr(c.ratePerReel)}</TableCell>
            <TableCell className="text-right text-small text-muted-foreground">{ago(c.addedAt)}</TableCell>
            <TableCell className="text-right">{["changes", "rejected"].includes(c.status) && <Button asChild size="sm" variant="outline"><Link href={`/analyst/add?edit=${c.id}`}>Fix and resend</Link></Button>}</TableCell>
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
        <h2 className="text-base">Full database and export are locked</h2>
        <p className="mt-1 max-w-prose text-small text-body">
          You see only the creators you added, and this role can&apos;t export. The database is the product, so no single person can walk away with a copy. Duplicate checks still run against every record.
        </p>
      </div>
    </aside>
  );
}
