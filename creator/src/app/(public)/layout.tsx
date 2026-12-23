import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { authFonts } from "@/components/auth-fonts";
import { FlowPath, FlowScene } from "@/components/flow";
import { site } from "@/config/site";
import styles from "@/components/auth.module.css";

const branches = [
  { id: "isha", x: 18, y: 26, size: 116, path: "M-20 312 C118 303 139 208 252 208 S434 302 609 302" },
  { id: "arnav", x: 80, y: 72, size: 108, path: "M1430 660 C1294 660 1282 576 1120 576 S947 454 800 454" },
  { id: "jai", x: 8, y: 49, size: 72, path: "M-100 82 C40 114 77 239 112 392 S340 480 644 432" },
  { id: "nitara", x: 83, y: 24, size: 92, path: "M1430 91 C1310 98 1284 192 1162 192 S974 318 814 318" },
  { id: "vidhi", x: 22, y: 76, size: 90, path: "M-55 823 C84 637 98 643 308 608 S381 494 570 494" },
  { id: "pihu", x: 93, y: 46, size: 70, path: "M1390 843 C1402 680 1333 573 1302 368 S868 414 832 414" },
];

function AuthNetwork() {
  return (
    <div aria-hidden className={styles.network}>
      <svg className="size-full" viewBox="0 0 1400 800" preserveAspectRatio="none">
        {branches.map(({ path, id }, i) => (
          <g key={id}>
            <path d={path} fill="none" stroke="currentColor" strokeOpacity=".23" vectorEffect="non-scaling-stroke" />
            <FlowPath d={path} length={.09} duration={4.6} delay={-i * .76} width={2.3} />
          </g>
        ))}
        {[[55,232], [379,384], [1133,275], [1320,461], [204,520], [1008,667], [310,101]].map(([x,y]) => (
          <circle key={x} cx={x} cy={y} r={x % 5 ? 2 : 4} fill="currentColor" opacity=".55" />
        ))}
      </svg>
      <svg className="size-full min-[750px]:hidden" viewBox="0 0 390 750" preserveAspectRatio="none">
        {["M-10 6 Q72 86 185 40 T406 36", "M-10 85 Q73 -14 213 42 T398 23", "M412 704 Q261 625 204 673 T-12 641", "M-20 708 Q77 666 214 687 T411 653"].map((path, i) => (
          <g key={path}>
            <path d={path} fill="none" stroke="currentColor" strokeOpacity=".25" />
            <FlowPath d={path} delay={-i * .94} duration={4.2} />
          </g>
        ))}
      </svg>
      {branches.map(({ id, x, y, size }, i) => (
        <div key={id} className={styles.portrait} style={{ left: x + "%", top: y + "%", width: size / 14 + "%", animationDelay: (i * .09) + "s" }}>
          <Image src={`/portraits/${id}.webp`} alt="" width={200} height={200} unoptimized />
        </div>
      ))}
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <FlowScene label="background" className={`marketing ${authFonts} ${styles.scene}`}>
      <AuthNetwork />
      <header className="border-b border-white/15">
        <div className="wrap flex h-[68px] items-center justify-between gap-3">
          <Link href="/" aria-label={site.title} className="focus-ring flex min-h-11 items-center rounded-lg"><Logo /></Link>
          <a href={site.main} className="focus-ring rounded py-3 text-sm font-medium text-white/85 hover:text-white">I&apos;m a brand</a>
        </div>
      </header>
      <main className="grid flex-1 place-items-center px-3 py-6 sm:px-6">
        {children}
      </main>
      <footer className="flex min-h-[68px] items-center justify-center gap-6 text-sm text-white/80">
        <a href={`${site.main}/privacy`} className="focus-ring py-3 hover:underline">Privacy</a>
        <a href={`${site.main}/terms`} className="focus-ring py-3 hover:underline">Terms</a>
        <a href={`${site.main}/contact`} className="focus-ring py-3 hover:underline">Contact</a>
      </footer>
    </FlowScene>
  );
}
