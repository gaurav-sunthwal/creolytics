import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-hero";
import { Photo } from "@/components/marketing/photo";
import { photos, type PhotoName } from "@/components/marketing/photos";

export const metadata: Metadata = { title: "Photo credits", description: "Who took the photographs on this site, and under which licence.", alternates: { canonical: "/photo-credits" } };

const link = "focus-ring rounded underline underline-offset-4 hover:text-primary";

export default function Page() {
  return (
    <div className="wrap pt-16 pb-16 lg:pt-20 lg:pb-24">
      <PageHero title="Photo credits">The photographs come from Wikimedia Commons. We resized and cropped them. The people and places shown have no connection with us.</PageHero>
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
      </ul>
    </div>
  );
}
