import { useId } from "react";
import { brands, type Brand } from "@/components/marketing/brand-icons";
import { cn } from "@/lib/utils";

/** A platform's own mark in its own colour. Instagram gets its gradient; Snapchat's yellow ghost gets an outline so it shows on light grounds. */
export function BrandIcon({ brand, className }: { brand: Brand; className?: string }) {
  const id = useId();
  const { name, hex, path } = brands[brand];
  const fill = brand === "instagram" ? `url(#${id})` : hex;
  return (
    <svg viewBox="-0.5 -0.5 25 25" role="img" aria-label={name} className={cn("size-6 shrink-0", className)}>
      {brand === "instagram" && (
        <defs>
          <radialGradient id={id} cx="0.3" cy="1.07" r="1.2">
            <stop offset="0" stopColor="#FFDD55" />
            <stop offset="0.1" stopColor="#FFDD55" />
            <stop offset="0.5" stopColor="#FF543E" />
            <stop offset="1" stopColor="#C837AB" />
          </radialGradient>
        </defs>
      )}
      <path d={path} fill={fill} stroke={brand === "snapchat" ? "#17201b" : undefined} strokeWidth={brand === "snapchat" ? 0.7 : undefined} strokeLinejoin="round" />
    </svg>
  );
}
