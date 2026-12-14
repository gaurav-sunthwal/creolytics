import Link from "next/link";
import { Photo } from "@/components/marketing/photo";
import { Button } from "@/components/ui/button";

/** Closing scene. The lake's empty sky holds the words, so keep the title short. */
export function Cta({ title = "Your next ten creators are already in here", text }: { title?: string; text?: string }) {
  return (
    <section className="relative min-h-[620px] overflow-hidden bg-[#e6e6e8] lg:min-h-[min(66vw,980px)]">
      <div className="absolute inset-x-0 bottom-0 h-[420px] mask-t-from-75% lg:h-[min(66vw,980px)] lg:mask-none"><Photo name="jaipur" sizes="100vw" decorative className="object-top" /></div>
      <div className="wrap relative pt-14 text-center lg:pt-16">
        <h2 className="mx-auto max-w-3xl text-[clamp(2.5rem,1.6rem+3.6vw,4.75rem)] leading-[0.98]">{title}</h2>
        {text && <p className="mx-auto mt-3 max-w-lg text-balance text-foreground">{text}</p>}
        <div className="mt-6 flex flex-wrap justify-center gap-3"><Button asChild size="lg" variant="dark"><Link href="/signup">Start free trial</Link></Button><Button asChild size="lg" variant="outline"><Link href="/book-demo">Book a demo</Link></Button></div>
      </div>
    </section>
  );
}
