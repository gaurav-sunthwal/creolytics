import { cn } from "@/lib/utils";

export function Field({ id, label, error, hint, className, children }: {
  id: string; label: string; error?: string; hint?: string; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children}
      {error ? <p className="text-small text-destructive" role="alert">{error}</p> : hint && <p className="text-small text-muted-foreground">{hint}</p>}
    </div>
  );
}
