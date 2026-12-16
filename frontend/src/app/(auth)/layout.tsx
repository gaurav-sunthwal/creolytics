import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Logo } from "@/components/brand";
import { AuthAside } from "@/components/marketing/auth-aside";
import { site } from "@/config/site";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="marketing grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <header className="self-start"><Link href="/" aria-label={`${site.name} home`} className="focus-ring flex min-h-11 items-center rounded-lg"><Logo /></Link></header>
        <main className="mx-auto flex w-full max-w-md flex-1 animate-page-in flex-col justify-center py-10">{children}</main>
        <footer className="text-small text-muted-foreground"><Link href="/privacy" className="focus-ring rounded hover:text-foreground">Privacy</Link> and <Link href="/terms" className="focus-ring rounded hover:text-foreground">Terms</Link></footer>
      </div>
      <aside className="flex flex-col items-center justify-center border-l bg-subtle p-12 max-lg:hidden">
        <AuthAside />
        <p className="mt-10 flex items-center gap-2 text-lead font-medium"><BadgeCheck className="size-5 text-primary" /> Anything unclear is checked by a person first.</p>
      </aside>
    </div>
  );
}
