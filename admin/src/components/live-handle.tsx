import Link from "next/link";
import type { Creator } from "@/types";

/**
 * A creator's handle, linked to their full page when the record came from a live look-up.
 * Sample creators are invented, so their handle could belong to a stranger. They have a score but were never read from a platform.
 */
export function LiveHandle({ creator, base }: { creator: Pick<Creator, "handle" | "platform" | "qualityScore"> & { statsAt?: number | null }; base: string }) {
  const handle = creator.handle.replace(/^@/, "");
  if (creator.qualityScore !== null && !creator.statsAt) return <>@{handle}</>;
  // A look-up costs an API credit, so nothing is loaded before a click.
  return <Link prefetch={false} href={`${base}/${creator.platform ?? "instagram"}/${handle}`} className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">@{handle}</Link>;
}
