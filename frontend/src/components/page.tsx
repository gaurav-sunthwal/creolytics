"use client";

import NumberFlow from "@number-flow/react";
import { CircleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageHeader({ title, children, actions }: { title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0 flex-1 basis-80 [overflow-wrap:anywhere]">
        <h1 className="display text-[clamp(1.75rem,1.4rem+1vw,2.125rem)] leading-tight">{title}</h1>
        {children && <p className="mt-1 max-w-prose text-sm leading-relaxed text-body">{children}</p>}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, note, actions, className, children }: {
  title?: string; note?: string; actions?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 overflow-hidden rounded-2xl border bg-card", className)}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-4">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <h2 className="display text-[19px] leading-snug">{title}</h2>
            {note && <p className="mt-0.5 text-small text-muted-foreground">{note}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note, suffix, children, icon: Icon, featured }: { featured?: boolean; icon?: LucideIcon; label: string; value: number | string; note?: React.ReactNode; suffix?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("min-w-0 rounded-2xl border bg-card p-4 sm:p-5", featured && "border-transparent bg-primary text-white [&_dt]:text-white [&_dd]:text-white [&_[role=progressbar]]:bg-white/25 [&_[role=progressbar]>div]:bg-secondary")}>
      <dt className="flex min-h-10 items-start justify-between gap-2 text-sm font-medium text-body xl:min-h-6">
        {label}
        {Icon && <Icon aria-hidden className="size-[18px] shrink-0 opacity-80 max-sm:hidden" strokeWidth={1.75} />}
      </dt>
      <dd className="display mt-1 flex min-h-10 items-center text-[clamp(1.55rem,2.6vw,2.2rem)] leading-none [overflow-wrap:anywhere]">
        {typeof value === "number" ? <NumberFlow value={value} locales="en-IN" suffix={suffix} /> : value}
      </dd>
      {note && <dd className="mt-2 text-small text-muted-foreground">{note}</dd>}
      {children && <dd className="mt-2">{children}</dd>}
    </div>
  );
}

/** Two columns on small screens and four when the workspace has room. */
export function Stats({ children }: { children: React.ReactNode }) {
  return <dl className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:max-lg:grid-cols-4 xl:grid-cols-4">{children}</dl>;
}

export function Meter({ value, max, label, tone = "primary" }: { value: number; max: number; label: string; tone?: "primary" | "danger" }) {
  const share = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.min(value, max)} aria-valuemin={0} aria-valuemax={max} className="h-2 overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full origin-left rounded-full transition-[width] duration-700 ease-out", tone === "danger" ? "bg-destructive" : "bg-primary")} style={{ width: `${share}%` }} />
    </div>
  );
}

export function Empty({ icon: Icon, title, children, action }: { icon?: LucideIcon; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-5 py-14 text-center">
      {Icon && <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-secondary text-primary"><Icon className="size-5" strokeWidth={1.75} /></span>}
      <p className="display text-lg">{title}</p>
      {children && <p className="mt-1 max-w-sm text-balance text-body">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y border-t" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="ml-auto h-4 w-16 max-sm:hidden" />
          <Skeleton className="h-4 w-16 max-md:hidden" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </div>
  );
}

type Query<T> = { data: T | undefined; error: Error | null; refetch: () => unknown; isFetching: boolean };

/** Loading, error and ready states for one service call. */
export function Loaded<T>({ query, skeleton = <PageSkeleton />, children }: { query: Query<T>; skeleton?: React.ReactNode; children: (data: T) => React.ReactNode }) {
  if (query.data !== undefined) return children(query.data);
  if (query.error)
    return (
      <div role="alert" className="rounded-2xl border bg-card">
        <Empty icon={CircleAlert} title="This didn't load" action={<Button variant="outline" loading={query.isFetching} onClick={() => query.refetch()}>Try again</Button>}>
          {query.error.message}
        </Empty>
      </div>
    );
  return skeleton;
}
