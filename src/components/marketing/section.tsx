import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion";

export function Section({ id, tone = "white", className, children }: { id?: string; tone?: "white" | "subtle"; className?: string; children: React.ReactNode }) {
  return <section id={id} className={cn(tone === "subtle" && "bg-subtle")}><div className={cn("wrap py-16 lg:py-24", className)}>{children}</div></section>;
}

export function Heading({ title, children, center, as: Tag = "h2", className }: { title: string; children?: React.ReactNode; center?: boolean; as?: "h1" | "h2"; className?: string }) {
  return (
    <Reveal className={cn("max-w-2xl", center && "mx-auto text-center", className)}>
      <Tag className={Tag === "h1" ? "text-display" : "text-h2"}>{title}</Tag>
      {children && <p className="mt-4 text-lead text-balance text-body">{children}</p>}
    </Reveal>
  );
}
