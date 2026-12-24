import { RemoteImage } from "@/components/remote-image";
import { cn } from "@/lib/utils";

// Soft backgrounds with ink dark enough to read at small sizes.
const PASTELS = [
  ["#e3e9ff", "#2a3fb0"], ["#ffe6dc", "#8f3a14"], ["#ddf3e6", "#17643a"], ["#fff0cc", "#7a5000"],
  ["#f3e4fb", "#6d2b8f"], ["#dcf1f6", "#0f5a6e"], ["#fde3ec", "#97244f"], ["#e9ecda", "#4f5a17"],
];

/** Their picture when we have one. Otherwise initials on a pastel picked from the first name, so it stays the same before and after an unlock. */
export function Avatar({ name, src, className, sizes = "56px" }: { name: string; src?: string | null; className?: string; sizes?: string }) {
  const words = name.replace(/[^\p{L}\s&]/gu, "").split(/[\s&]+/).filter(Boolean);
  const initials = words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  let h = 0;
  for (const ch of words[0] ?? "") h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [background, color] = PASTELS[h % PASTELS.length];
  return (
    <span aria-hidden style={{ background, color }} className={cn("relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold", className)}>
      <RemoteImage src={src} sizes={sizes} fallback={initials} />
    </span>
  );
}
