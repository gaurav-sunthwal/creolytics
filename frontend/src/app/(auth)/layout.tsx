import Link from "next/link";
import { Logo } from "@/components/brand";
import { site } from "@/config/site";
import styles from "./auth.module.css";

/** Draws flat shapes as if they lie on a table: a phone, the reel lifted off it, and the rate above. */
const lying = (x: number, y: number) => `matrix(.866 .5 -.866 .5 ${x} ${y})`;

function CornerArt() {
  return (
    <svg aria-hidden viewBox="0 0 330 350" className={styles.art}>
      <g strokeLinejoin="round">
        <rect width="124" height="214" rx="20" transform={lying(202, 176)} fill="#0a1813" />
        <rect width="124" height="214" rx="20" transform={lying(202, 162)} fill="#8faa87" />
        <rect width="124" height="214" rx="20" transform={lying(202, 150)} fill="#f3efe6" />
        <rect x="9" y="9" width="106" height="196" rx="12" transform={lying(202, 150)} fill="#2f594b" />
        <g transform={lying(202, 150)} fill="#8faa87">
          <circle cx="28" cy="176" r="10" />
          <rect x="46" y="166" width="54" height="7" rx="3.5" />
          <rect x="46" y="179" width="34" height="7" rx="3.5" />
        </g>
        <rect width="104" height="118" rx="14" transform={lying(202, 104)} fill="#c98f1f" />
        <rect width="104" height="118" rx="14" transform={lying(202, 96)} fill="#f2b441" />
        <path d="M73 38 L59 87 L24 52 Z" transform={lying(202, 96)} fill="#10241d" stroke="#10241d" strokeWidth="6" />
        <circle cx="30" cy="30" r="30" transform={lying(202, 40)} fill="#8faa87" />
        <circle cx="30" cy="30" r="30" transform={lying(202, 32)} fill="#fff" />
        <path d="M19 14h22M19 23h22M19 14h7a9 9 0 0 1 0 18h-7l15 14" transform="translate(202 62) scale(1 .66) translate(-30 -30)" fill="none" stroke="#10241d" strokeWidth="4.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`marketing ${styles.scene}`}>
      <header className={styles.header}>
        <Link href="/" aria-label={`${site.name} home`} className="focus-ring inline-flex min-h-11 items-center rounded-lg"><Logo /></Link>
      </header>
      <main className={styles.main}>{children}</main>
      <CornerArt />
    </div>
  );
}
