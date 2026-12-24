"use client";

import { useEffect, useId, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Input } from "@/components/ui/input";
import { completions, parseQuery } from "@/lib/search";
import { creatorService } from "@/lib/services/creators";
import { cn } from "@/lib/utils";

/** The creator search field with suggestions under it. Its parent form handles Enter and must be `relative`.
 * `onOpen` shows a creator's side panel. Render that outside the form: the panel has forms of its own, whose submit would reach this one. */
export function SearchBox({ value, onChange, onSearch, onOpen, ...props }: { value: string; onChange: (text: string) => void; onSearch: (text: string) => void; onOpen: (creatorId: string) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Words that are filters aren't part of a name.
  const typed = parseQuery(value).q ?? "";
  const [name, setName] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setName(typed), 200);
    return () => clearTimeout(t);
  }, [typed]);
  const people = useQuery({ queryKey: ["suggest", name], queryFn: () => creatorService.suggest(name), enabled: open && name.trim().length > 1, placeholderData: keepPreviousData, staleTime: 60_000, retry: false });

  const close = () => { setOpen(false); setActive(-1); };
  const rows = [
    ...completions(value).map((c) => ({ key: c.text, pick: () => onSearch(c.text), body: <>
      <span className="flex size-8 shrink-0 items-center justify-center text-muted-foreground"><Search className="size-4" /></span>
      <span className="min-w-0 flex-1 truncate">{c.text}</span><span className="text-small text-body">{c.kind}</span>
    </> })),
    ...(typed.trim().length > 1 && name.trim().length > 1 ? people.data ?? [] : []).map((c) => ({ key: c.id, pick: () => onOpen(c.id), body: <>
      <Avatar name={c.name} src={c.avatar} className="size-8" sizes="32px" />
      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.name}</span><span className="block truncate text-small text-body">{c.handle}</span></span>
      <span className="max-w-[45%] truncate text-small text-body">{[c.category, c.city].filter(Boolean).join(", ")}</span>
    </> })),
  ];
  const shown = open && rows.length > 0;

  return (
    <>
      <Input
        {...props} value={value} maxLength={200} autoComplete="off"
        role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls={shown ? id : undefined} aria-activedescendant={shown && rows[active] ? `${id}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onBlur={close}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape" && shown) { e.preventDefault(); close(); }
          else if (e.key === "Enter") { if (shown && rows[active]) { e.preventDefault(); rows[active].pick(); } close(); }
          else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && rows.length) {
            e.preventDefault();
            setOpen(true);
            // One step past either end is the field itself.
            const n = rows.length + 1;
            setActive((active + 1 + (e.key === "ArrowDown" ? 1 : n - 1)) % n - 1);
          }
        }}
      />
      {shown && (
        // Keeping the focus in the field stops its blur from closing the list before the click lands.
        <ul id={id} role="listbox" aria-label="Suggestions" onMouseDown={(e) => e.preventDefault()} className="absolute inset-x-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-xl border bg-card p-1.5 text-left text-sm shadow-float">
          {rows.map((r, i) => (
            <li key={r.key} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => { r.pick(); close(); }}
              className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5", i === active && "bg-subtle")}>{r.body}</li>
          ))}
        </ul>
      )}
    </>
  );
}
