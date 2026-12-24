import { cn } from "@/lib/utils";

export function Section({ id, tone = "white", className, children }: { id?: string; tone?: "white" | "subtle"; className?: string; children: React.ReactNode }) {
  return <section id={id} className={cn(tone === "subtle" && "bg-subtle")}><div className={cn("wrap py-14 lg:py-20", className)}>{children}</div></section>;
}

export function Heading({ title, children, center, as: Tag = "h2", className }: { title: string; children?: React.ReactNode; center?: boolean; as?: "h1" | "h2"; className?: string }) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center", className)}>
      <Tag className={Tag === "h1" ? "text-display" : "text-h2"}>{title}</Tag>
      {children && <p className="mt-4 text-lead text-pretty text-body">{children}</p>}
    </div>
  );
}
