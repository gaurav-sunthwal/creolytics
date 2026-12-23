import Link from "next/link";
import { Send } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { StatusChip } from "@/components/badges";
import { Photo } from "@/components/marketing/photo";
import type { PhotoName } from "@/components/marketing/photos";
import { tableSamples } from "@/components/marketing/samples";
import { count, inr, maskName } from "@/lib/format";

const [isha, jai, nitara] = ["isha", "jai", "nitara"].map((id) => tableSamples.find((c) => c.id === id)!);

const Title = ({ children, note }: { children: React.ReactNode; note: string }) => <p className="flex items-baseline justify-between gap-3 pb-3 font-medium">{children}<span className="text-small font-normal text-muted-foreground">{note}</span></p>;
const Row = ({ c }: { c: typeof isha }) => (
  <p className="flex items-center gap-3 border-t py-2.5"><Avatar name={c.name} src={`/portraits/${c.id}.webp`} /><span className="min-w-0 flex-1 text-sm font-medium">{maskName(c.name)}<span className="block text-xs font-normal text-muted-foreground">{c.category}, {c.city}</span></span><span className="figures text-small">{inr(c.price)}</span></p>
);

// What each kind of client has on screen, drawn with the example creators.
const audiences: { photo: PhotoName; title: string; text: string; link: [string, string]; screen: React.ReactNode }[] = [
  {
    photo: "palette", title: "D2C and online brands", text: "Find creators who sell in your category and city, and know the cost of a campaign before you start it.", link: ["Start free", "/signup"],
    screen: <><Title note="2 creators">Lipstick launch</Title><Row c={nitara} /><Row c={isha} /><p className="flex justify-between border-t pt-3 text-sm font-medium">One reel each<span className="figures">{inr(nitara.price + isha.price)}</span></p></>,
  },
  {
    photo: "chai", title: "Agencies", text: "Keep every client's lists apart, share them with your team, and show brands numbers they can check.", link: ["See agency features", "/agencies"],
    screen: <><Title note="3 clients">Your lists</Title>{([["Tea brand", 8, "approved"], ["Clothing label", 12, "pending"], ["City café", 5, "approved"]] as const).map(([name, n, status]) => <p key={name} className="flex items-center justify-between gap-3 border-t py-2.5 last:pb-0"><span className="text-sm font-medium">{name}<span className="block text-xs font-normal text-muted-foreground">{count(n, "creator")}</span></span><StatusChip status={status} /></p>)}</>,
  },
  {
    photo: "laddu", title: "Your first campaign", text: "No agency, no big budget. Pick a city and a price, and message creators the same day.", link: ["Book a demo", "/book-demo"],
    screen: <><Title note="Under ₹12K">Food in Surat</Title><Row c={jai} /><p className="mt-1 flex items-end gap-2 rounded-lg bg-secondary p-3 text-sm text-pretty">We make laddus in Surat. Would you try a box in your next reel?<Send aria-hidden className="size-4 shrink-0 text-primary" strokeWidth={1.5} /></p></>,
  },
];

export function Audiences() {
  return (
    <ul className="mt-12 grid gap-x-6 gap-y-14 lg:grid-cols-3">
        {audiences.map(({ photo, title, text, link: [label, href], screen }, i) => (
          <li key={title} style={{ "--i": i } as React.CSSProperties} className="reveal group flex flex-col">
            <div className="relative flex h-[440px] items-end overflow-hidden rounded-2xl p-4 sm:p-5">
              <Photo name={photo} sizes="(min-width: 64rem) 400px, 100vw" decorative className="transition-transform duration-700 ease-out group-hover:scale-[1.03]" />
              <div className="relative w-full max-w-sm rounded-xl bg-card p-4 shadow-float">{screen}</div>
            </div>
            <h3 className="mt-6 text-2xl">{title}</h3>
            <p className="mt-2 mb-4 max-w-md text-base text-pretty text-body">{text}</p>
            <Link href={href} className="text-link mt-auto">{label}</Link>
          </li>
        ))}
    </ul>
  );
}
