import Link from "next/link";
import { Logo } from "@/components/brand";
import { site } from "@/config/site";

export default function Layout({ children }: { children: React.ReactNode }) {
  const link = "focus-ring rounded hover:text-foreground";
  return (
    <div className="marketing auth-scene flex min-h-dvh flex-col px-5 sm:px-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-5">
        <Link href="/" aria-label={site.title} className="focus-ring flex min-h-11 items-center rounded-lg"><Logo /></Link>
        <a href={site.main} className="focus-ring rounded text-small font-medium text-body hover:text-foreground">I&apos;m a brand</a>
      </header>
      <main className="mx-auto w-full max-w-6xl flex flex-1 flex-col justify-center py-8 lg:py-14">{children}</main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-5 gap-y-2 rounded-t-xl bg-card/90 px-5 py-5 text-small text-body">
        <a href={`${site.main}/privacy`} className={link}>Privacy</a><a href={`${site.main}/terms`} className={link}>Terms</a><a href={`${site.main}/contact`} className={link}>Contact</a>
      </footer>
    </div>
  );
}
