"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const ANY = "any";
type Option = string | { value: string; label: string };

/** A select that looks like a filter pill. An empty value means the filter is off. */
export function FilterPill({ label, value, options, onChange, required }: {
  label: string; value: string; options: Option[]; onChange: (value: string) => void; required?: boolean;
}) {
  return (
    <Select value={value || ANY} onValueChange={(v) => onChange(v === ANY ? "" : v)}>
      <SelectTrigger
        aria-label={label}
        size="sm"
        className={cn(
          "touch-target rounded-full! border-transparent bg-muted text-small font-medium hover:border-transparent hover:bg-muted-hover",
          value && !required && "bg-secondary text-primary hover:bg-secondary-hover [&_svg]:text-primary!",
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-80">
        {!required && <SelectItem value={ANY}>{value ? `Any ${label.toLowerCase()}` : label}</SelectItem>}
        {options.map((o) => {
          const { value: v, label: text } = typeof o === "string" ? { value: o, label: o } : o;
          return <SelectItem key={v} value={v}>{text}</SelectItem>;
        })}
      </SelectContent>
    </Select>
  );
}
