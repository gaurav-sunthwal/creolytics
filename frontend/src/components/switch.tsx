"use client";

import { Switch as Primitive } from "radix-ui";

export function Switch({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <Primitive.Root aria-label={label} checked={checked} disabled={disabled} onCheckedChange={onChange} className="focus-ring relative h-6 w-10 shrink-0 rounded-full bg-[#8b909c] transition-colors before:absolute before:-inset-2.5 disabled:opacity-50 data-[state=checked]:bg-primary">
      <Primitive.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white transition-transform duration-200 ease-out data-[state=checked]:translate-x-[18px]" />
    </Primitive.Root>
  );
}
