import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion";

export function Section({ id, tone = "white", className, children }: { id?: string; tone?: "white" | "subtle"; className?: string; children: React.ReactNode }) {
  return <section id={id} className={cn(tone === "subtle" && "bg-subtle")}><div className={cn("wrap py-16 lg:py-28", className)}>{children}</div></section>;
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-eyebrow mb-4", className)}>{children}</p>;
}

export function Heading({ title, eyebrow, children, center, as: Tag = "h2", className }: { title: string; eyebrow?: string; children?: React.ReactNode; center?: boolean; as?: "h1" | "h2"; className?: string }) {
  return (
    <Reveal className={cn("max-w-2xl", center && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Tag className={Tag === "h1" ? "text-display" : "text-h2"}>{title}</Tag>
      {children && <p className="mt-4 text-lead text-balance text-body">{children}</p>}
    </Reveal>
  );
}
