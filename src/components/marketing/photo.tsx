import Image from "next/image";
import { photos, type PhotoName } from "@/components/marketing/photos";
import { cn } from "@/lib/utils";

/** Fills its parent, which needs `relative` and a size. Pass `decorative` when the text beside it already says the same. */
export function Photo({ name, sizes, className, preload, decorative }: { name: PhotoName; sizes: string; className?: string; preload?: boolean; decorative?: boolean }) {
  const { src, alt } = photos[name];
  return <Image src={src} alt={decorative ? "" : alt} fill sizes={sizes} placeholder="blur" preload={preload} className={cn("object-cover", className)} />;
}

/** The shop tag that carries a price. Used only for prices. */
export function PriceTag({ children, note, className }: { children: React.ReactNode; note?: string; className?: string }) {
  return (
    <span className={cn("inline-block origin-left -rotate-3 drop-shadow-[0_2px_3px_rgba(11,11,15,0.28)]", className)}>
      <span className="price-tag flex flex-col justify-center bg-white py-2.5 pr-4 pl-10 text-left text-foreground">
        <span className="text-xl leading-none font-semibold tracking-[-0.03em] whitespace-nowrap tabular-nums">{children}</span>
        {note && <span className="mt-1 text-xs leading-none whitespace-nowrap text-body">{note}</span>}
      </span>
    </span>
  );
}
