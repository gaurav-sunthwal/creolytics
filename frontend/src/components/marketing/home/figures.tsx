"use client";

import dynamic from "next/dynamic";

// Hairline draws in the browser only, and both figures sit far below the first screen, so they load on their own.
const Space = () => <div className="aspect-[5/4]" />;
export const HubFigure = dynamic(() => import("@lucasmarkes/hairline/react").then(m => m.Hub), { ssr: false, loading: Space });
export const LockersFigure = dynamic(() => import("@lucasmarkes/hairline/react").then(m => m.Lockers), { ssr: false, loading: Space });
