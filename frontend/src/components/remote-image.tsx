"use client";

import { useState } from "react";
import Image from "next/image";

// Only Instagram's pictures have to come through our server. The other sites let a browser load theirs.
const INSTAGRAM = /^https:\/\/[\w.-]+\.(cdninstagram\.com|fbcdn\.net)\//;

/** Picture links from these sites expire, so a broken one gives way to `fallback`. */
export function RemoteImage({ src, sizes, fallback }: { src?: string | null; sizes: string; fallback: React.ReactNode }) {
  const [broken, setBroken] = useState<string>();
  return src && broken !== src ? <Image src={src} alt="" fill sizes={sizes} unoptimized={!INSTAGRAM.test(src)} referrerPolicy="no-referrer" className="object-cover" onError={() => setBroken(src)} /> : fallback;
}
