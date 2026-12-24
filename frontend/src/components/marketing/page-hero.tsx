import { cn } from "@/lib/utils";

export function PageHero({ title, children, center, className }: { title: string; children?: React.ReactNode; center?: boolean; className?: string }) {
  return (
    <div className={cn("max-w-3xl animate-page-in", center && "mx-auto text-center", className)}>
      <h1 className="text-display">{title}</h1>
      {children && <p className={cn("mt-5 max-w-2xl text-lead text-pretty text-body", center && "mx-auto")}>{children}</p>}
    </div>
  );
}
