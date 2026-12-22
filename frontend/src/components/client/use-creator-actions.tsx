"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ListPlus, Plus } from "lucide-react";
import { NewListDialog } from "@/components/client/dialogs";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAction } from "@/hooks/use-action";
import { count } from "@/lib/format";
import { creatorService } from "@/lib/services/creators";
import { shortlistService } from "@/lib/services/lists";
import { cn } from "@/lib/utils";

const ProfileDrawer = dynamic(() => import("./profile-drawer").then(m => m.ProfileDrawer));

/** Unlocking, shortlisting and the profile drawer, shared by every client page. Render `overlays` once. */
export function useCreatorActions() {
  const [openId, setOpenId] = useState<string>();
  const [newListFor, setNewListFor] = useState<string[]>();
  const { data: lists = [] } = useQuery({ queryKey: ["lists"], queryFn: shortlistService.all });
  const unlock = useAction(creatorService.unlock, (r) => ({ title: `${r.name} unlocked`, description: `1 credit used, ${r.credits} left.` }));
  const add = useAction((listId: string, ids: string[]) => shortlistService.add(listId, ids), (_, listId, ids) => `${count(ids.length, "creator")} added to ${lists.find((l) => l.id === listId)?.name}`);
  const remove = useAction(shortlistService.removeCreator, (_, listId) => `Removed from ${lists.find((l) => l.id === listId)?.name}`);

  /** Pass one creator to toggle it, or several to add them all. */
  const listMenu = (ids: string[], trigger?: React.ReactNode, done?: () => void) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger ?? <Button size="icon-sm" variant="ghost" aria-label="Add to shortlist" title="Add to shortlist"><ListPlus /></Button>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-1.5">
        <DropdownMenuLabel>Add to shortlist</DropdownMenuLabel>
        {lists.map((l) => {
          const has = ids.every((id) => l.creatorIds.includes(id));
          return (
            <DropdownMenuItem key={l.id} disabled={l.locked} className="py-2" onSelect={() => (has && ids.length === 1 ? remove.run([l.id, ids[0]]) : add.run([l.id, ids], done))}>
              <Check className={cn(!has && "invisible")} />
              <span className="truncate">{l.name}</span>
              {l.locked && <span className="ml-auto text-xs">Locked</span>}
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="py-2" onSelect={() => setNewListFor(ids)}><Plus /> New shortlist</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const unlockingId = unlock.busyWith?.[0];
  const overlays = (
    <>
      {openId && (
        <ProfileDrawer
          id={openId} onOpen={setOpenId} onClose={() => setOpenId(undefined)} onUnlock={(id) => unlock.run([id])} busy={unlockingId === openId}
          listMenu={(c) => listMenu([c.id], <Button size="icon" variant="outline" aria-label="Add to shortlist" title="Add to shortlist"><ListPlus /></Button>)}
        />
      )}
      {newListFor && <NewListDialog creatorIds={newListFor} onClose={() => setNewListFor(undefined)} />}
    </>
  );

  return { unlock: (id: string) => unlock.run([id]), unlockingId, removeFromList: (listId: string, id: string) => remove.run([listId, id]), lists, listMenu, openProfile: setOpenId, overlays };
}
