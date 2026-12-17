import Link from "next/link";
import { Logo } from "@/components/brand";
import { site } from "@/config/site";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="marketing auth-scene flex min-h-dvh flex-col px-4 sm:px-10">
      <header className="flex items-center justify-between gap-3 py-5">
        <Link href="/" aria-label={`${site.name} home`} className="focus-ring flex min-h-11 items-center rounded-lg"><Logo className="text-xl" /></Link>
        <span className="text-sm font-medium text-primary">Client portal</span>
      </header>
      <main className="mx-auto my-auto w-full max-w-[470px] py-6">
        <div className="auth-card">{children}</div>
      </main>
      <footer className="flex justify-center gap-5 py-5 text-sm text-deep"><Link href="/privacy" className="focus-ring hover:underline">Privacy</Link><Link href="/terms" className="focus-ring hover:underline">Terms</Link></footer>
    </div>
  );
}
