import Image from "next/image";
import { photos, type PhotoName } from "@/components/marketing/photos";
import { cn } from "@/lib/utils";

/** Fills its parent, which needs `relative` and a size. Pass `decorative` when the text beside it already says the same. */
export function Photo({ name, sizes, className, preload, decorative }: { name: PhotoName; sizes: string; className?: string; preload?: boolean; decorative?: boolean }) {
  const { src, alt } = photos[name];
  return <Image src={src} alt={decorative ? "" : alt} fill sizes={sizes} placeholder="blur" preload={preload} className={cn("object-cover", className)} />;
}
