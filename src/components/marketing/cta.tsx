import Image from "next/image";
import Link from "next/link";
import mark from "@/assets/logo-mark.png";
import { Reveal } from "@/components/motion";
import { Button } from "@/components/ui/button";

/** Closing call to action: one deep forest panel, the heron standing in the corner. */
export function Cta({ title = "Your next ten creators are already in here", text = "No card required. Start with free unlocks and see the data for yourself." }: { title?: string; text?: string }) {
  return (
    <section className="wrap py-16 lg:py-24">
      <Reveal className="relative overflow-hidden rounded-[28px] bg-deep px-6 py-16 text-center text-white sm:px-12 lg:py-24">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(50%_70%_at_20%_110%,color-mix(in_srgb,var(--sage)_45%,transparent),transparent_70%),radial-gradient(40%_60%_at_95%_-10%,color-mix(in_srgb,var(--sand)_30%,transparent),transparent_70%)]" />
        <div aria-hidden className="absolute right-12 bottom-0 hidden rounded-t-[28px] bg-linen px-7 pt-7 pb-3 lg:block"><Image src={mark} alt="" className="h-36 w-auto origin-bottom hover:animate-nod" /></div>
        <div className="relative">
          <h2 className="mx-auto max-w-3xl text-[clamp(2.25rem,1.6rem+3vw,4rem)] leading-[1.04]">{title}</h2>
          {text && <p className="mx-auto mt-4 max-w-lg text-lead text-balance text-white/75">{text}</p>}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="bg-white text-foreground hover:bg-linen"><Link href="/signup">Get started free</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:border-white/60 hover:bg-white/10"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
