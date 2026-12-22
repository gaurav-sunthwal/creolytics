import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** Shared by Discover, saved creators and the public catalogue. */
export function CreatorSheet({ name, onClose, children }: { name: string; onClose: () => void; children: React.ReactNode }) {
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent className="w-full! gap-0 sm:max-w-[min(1080px,91vw)]! print:static print:h-auto print:max-w-none!">
      <SheetTitle className="truncate border-b py-5 pr-16 pl-5 text-sm font-medium text-body sm:pl-8 print:hidden">{name}</SheetTitle>
      <SheetDescription className="sr-only">Creator profile, performance and booking details</SheetDescription>
      <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-5 pb-7 sm:px-8 print:overflow-visible print:p-0">
        {children}
      </div>
    </SheetContent>
  </Sheet>;
}
