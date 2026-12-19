import Image from "next/image";
import { portraits } from "@/components/marketing/portraits";
import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-hero";
import { Photo } from "@/components/marketing/photo";
import { photos, type PhotoName } from "@/components/marketing/photos";

export const metadata: Metadata = { title: "Photo credits", description: "Who took the photographs on this site, and under which licence.", alternates: { canonical: "/photo-credits" } };

const link = "focus-ring rounded underline underline-offset-4 hover:text-primary";

export default function Page() {
  return (
    <div className="wrap pt-16 pb-16 lg:pt-20 lg:pb-24">
      <PageHero title="Photo credits">We cropped and resized photographs from Wikimedia Commons and Unsplash. Portraits illustrate fictional profiles. Names, rates and activity in the examples do not describe the people pictured or imply endorsement.</PageHero>
      <ul className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(photos) as PhotoName[]).map((name) => {
          const p = photos[name];
          return (
            <li key={name}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-lg"><Photo name={name} sizes="(min-width: 1024px) 290px, 100vw" /></div>
              <p className="mt-3 font-medium">{p.by}</p>
              <p className="text-small text-body"><a href={p.source} className={link}>Original<span className="sr-only">: {p.alt}</span></a>, <a href={p.licenceUrl} className={link}>{p.licence}</a></p>
            </li>
          );
        })}
        {portraits.map(({ by, source, image }) => (
          <li key={image}>
            <Image src={image} alt="" width={360} height={270} unoptimized className="aspect-[4/3] w-full rounded-lg object-cover" />
            <p className="mt-3 font-medium">{by}</p>
            <p className="text-small text-body"><a href={source} className={link}>Original<span className="sr-only"> by {by}</span></a>, <a href="https://unsplash.com/license" className={link}>Unsplash Licence</a></p>
          </li>
        ))}
      </ul>
    </div>
  );
}
