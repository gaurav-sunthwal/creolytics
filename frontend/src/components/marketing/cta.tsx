import Image from "next/image";
import Link from "next/link";
import mark from "@/assets/logo-mark.png";
import { Button } from "@/components/ui/button";

/** Closing call to action. The heron stands on the panel's bottom edge, the way it stands at the water. */
export function Cta({ title = "Your next ten creators are already in here", text = "Start with 10 free unlocks. No card needed." }: { title?: string; text?: string }) {
  return (
    <section className="wrap py-20 lg:py-28">
      <div className="relative overflow-hidden rounded-[20px] bg-deep px-6 pt-14 pb-16 text-white sm:px-12 lg:grid lg:grid-cols-[1fr_auto] lg:items-end lg:gap-12 lg:px-16 lg:pt-20 lg:pb-0">
        <div className="lg:pb-20">
          <h2 className="max-w-2xl text-[clamp(2rem,1.5rem+2.4vw,3.5rem)] leading-[1.05]">{title}</h2>
          {text && <p className="mt-4 max-w-lg text-lead text-white/70">{text}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-white text-foreground hover:bg-linen"><Link href="/signup">Start free</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-transparent text-white hover:border-white/50 hover:bg-white/5"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
        <div aria-hidden className="hidden rounded-t-2xl bg-linen px-8 pt-8 pb-2 lg:block"><Image src={mark} alt="" className="h-40 w-auto origin-bottom hover:animate-nod" /></div>
      </div>
    </section>
  );
}
