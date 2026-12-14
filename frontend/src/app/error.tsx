"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { resetDemo } from "@/components/user-menu";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto max-w-md px-4 py-24">
      <h1 className="text-title">This page couldn&apos;t load</h1>
      <p className="mt-2 mb-6 text-body">Try again. If it keeps happening, reset the demo data and then try once more.</p>
      <div className="flex flex-wrap gap-3"><Button onClick={() => retry()}>Try again</Button><Button variant="outline" onClick={() => { resetDemo(); retry(); }}>Reset demo data</Button></div>
    </div>
  );
}
