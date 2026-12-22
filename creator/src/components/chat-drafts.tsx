"use client";

import { createContext, useContext, useState } from "react";

// Drafts survive minimizing the chat and switching conversations, but never leave this signed-in workspace.
const Drafts = createContext<{ values: Record<string, string>; save: (id: string, value: string) => void } | null>(null);

export function ChatDrafts({ children }: { children: React.ReactNode }) {
  const [values, setValues] = useState<Record<string, string>>({});
  function save(id: string, value: string) {
    setValues(previous => {
      const next = { ...previous };
      if (value) next[id] = value;
      else delete next[id];
      return next;
    });
  }
  return <Drafts.Provider value={{ values, save }}>{children}</Drafts.Provider>;
}

export function useDrafts() {
  const drafts = useContext(Drafts);
  if (!drafts) throw new Error("Missing chat workspace");
  return drafts;
}
