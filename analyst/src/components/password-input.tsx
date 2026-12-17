"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

export function PasswordInput(props: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button type="button" aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => setVisible(!visible)}
        className="focus-ring absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-muted-foreground hover:text-primary">
        <Icon className="size-[18px]" strokeWidth={1.75} />
      </button>
    </div>
  );
}
