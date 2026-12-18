import Link from "next/link";
import type { Creator } from "@/types";

/** A creator's handle, linked to their full page. */
export function LiveHandle({ creator, base }: { creator: Pick<Creator, "handle" | "platform">; base: string }) {
  const handle = creator.handle.replace(/^@/, "");
  // A look-up costs an API credit, so nothing is loaded before a click.
  return <Link prefetch={false} href={`${base}/${creator.platform ?? "instagram"}/${handle}`} className="focus-ring rounded font-medium text-primary underline-offset-4 hover:underline">@{handle}</Link>;
}
