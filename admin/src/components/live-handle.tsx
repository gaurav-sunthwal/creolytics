import Link from "next/link";
import type { Creator } from "@/types";

/**
 * A creator's handle, linked to their full Instagram page when the record came from a live look-up.
 * Sample creators are invented, so their handle could belong to a stranger. They always have a quality score, and live ones never do.
 */
export function LiveHandle({ creator, base }: { creator: Pick<Creator, "handle" | "qualityScore">; base: string }) {
  const handle = creator.handle.replace(/^@/, "");
  if (creator.qualityScore !== null) return <>@{handle}</>;
  // A look-up costs an API credit, so nothing is loaded before a click.
  return <Link prefetch={false} href={`${base}/instagram/${handle}`} className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">@{handle}</Link>;
}
