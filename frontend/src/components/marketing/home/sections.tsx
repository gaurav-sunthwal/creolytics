import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { GoArrow } from "@/components/marketing/go-arrow";
import { toolLinks } from "@/components/marketing/links";
import { ProfileSearch } from "@/components/marketing/profile-search";
import { ApproveVisual, DealVisual, DiscoverVisual, VerifyVisual } from "@/components/marketing/visuals";
import { Button } from "@/components/ui/button";
import { plans, rupees, site } from "@/config/site";
import { full } from "@/lib/format";
import { HubFigure, LockersFigure } from "./figures";
import { Heron } from "./heron";
import styles from "./sections.module.css";

/** The heron's feathers as a tide: each band rises over the last as the page scrolls. */
function Strata() {
  return (
    <svg aria-hidden viewBox="0 0 1440 400" preserveAspectRatio="none" className={styles.strata}>
      <path fill="var(--sage)" d="M0 120 C260 20 420 190 760 110 S1240 0 1440 70 V400 H0 Z" />
      <path fill="var(--moss)" d="M0 230 C300 110 560 290 860 190 S1280 110 1440 170 V400 H0 Z" />
      <path fill="var(--forest)" d="M0 330 C240 230 600 380 900 285 S1300 220 1440 270 V401 H0 Z" />
    </svg>
  );
}

export function Lookup() {
  return (
    <section id="lookup" aria-labelledby="lookup-title" className={styles.lookup}>
      <Strata />
      <div className={`wrap ${styles.lookupGrid}`}>
        <div>
          <h2 id="lookup-title" className="reveal">Look up any profile, free</h2>
          <p className={styles.lede}>See public metrics and recent posts on Instagram, YouTube, X or LinkedIn. This one is live, not an example.</p>
          <div className={styles.search}><ProfileSearch examples /></div>
        </div>
        <HubFigure theme="dark" intensity={0.8} className={styles.hub} label="A hub linked to eight profiles. The one under the pointer rises." />
      </div>
    </section>
  );
}

const steps = [
  { title: "Find by industry and budget", text: "Choose a category and follower range. Narrow the list by language, typical views and price per reel.", link: ["Start a search", "/signup"], visual: <DiscoverVisual /> },
  { title: "Check where numbers come from", text: "Public posts show views and engagement. Analysts ask creators to confirm rates and contacts. Estimated prices are labelled as estimates.", link: ["How we check creators", "/about"], visual: <VerifyVisual /> },
  { title: "Contact your shortlist", text: "With Plus, unlock one profile at a time or request approval for a whole list. Approve this example to try it.", link: ["What Plus includes", "/pricing#compare"], visual: <ApproveVisual /> },
  { title: "Take the deal to approval", text: "With Max, agree on a fee, keep messages with the brief and review drafts in one place. Walk through a deal with Isha.", link: ["See Max in a demo", "/book-demo"], visual: <DealVisual /> },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className={styles.features}>
      <div className="wrap">
        <h2 id="features-title" className="reveal">From first search to signed deal</h2>
        <ol className={styles.stack}>
          {steps.map(({ title, text, link: [label, href], visual }, i) => (
            <li key={title} style={{ "--i": i } as React.CSSProperties}>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
                <Link href={href}>{label}</Link>
              </div>
              <div className={styles.demo}>{visual}</div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Security() {
  return (
    <section id="security" aria-labelledby="security-title" className={`wrap ${styles.security}`}>
      <LockersFigure theme="light" intensity={0.9} className={styles.lockers} label="Twelve lockers. The one under the pointer opens and the last one closes." />
      <div>
        <h2 id="security-title" className="reveal">One contact open at a time</h2>
        <p>Only clients with an unlock or an approved list can see contact details. Each view is logged, and opening another contact hides the last one.</p>
        <p><Link href="/privacy">Read the privacy policy</Link></p>
      </div>
    </section>
  );
}

export function Creators() {
  return (
    <section id="creators" aria-labelledby="creators-title" className={styles.creators}>
      <div className={styles.photo}>
        <Image src="/portraits/camera.webp" alt="A creator filming with a camera on a handheld gimbal" fill sizes="(min-width: 768px) 60vw, 100vw" />
      </div>
      <div className={`wrap ${styles.creatorsText}`}>
        <h2 id="creators-title">Your work.<br />Your rates.</h2>
        <p>Verify your Instagram, share your rates and choose paid work, product exchanges or a share of sales. Negotiate the fee before you commit.</p>
        <Button asChild size="lg"><a href={site.creatorsUrl}>Join as a creator<GoArrow /></a></Button>
      </div>
      <figure className={styles.chat}>
        <blockquote>Can you film a Hindi travel reel for ₹20,000?</blockquote>
        <blockquote>I can do ₹25,000 with location sound.</blockquote>
        <figcaption>Example offer and reply</figcaption>
      </figure>
    </section>
  );
}

const benefits = [
  "Explore creator profiles and public performance metrics.",
  "Compare rate cards, unlock contacts and send campaign briefs.",
  "Manage offers, conversations, agreements and approvals with your team.",
];

export function Plans() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={styles.pricing}>
      <div className={`wrap ${styles.pricingHead}`}>
        <h2 id="pricing-title" className="reveal">Start free, step up when campaigns do</h2>
        <Button asChild size="lg" variant="outline"><Link href="/pricing">Compare plans<GoArrow /></Link></Button>
      </div>
      <div className={styles.line}>
        <ul className={`wrap ${styles.plans}`}>
          {plans.map((p, i) => (
            <li key={p.name} style={{ "--i": i } as React.CSSProperties}>
              <h3>{p.name}</h3>
              <p className={styles.price}>{rupees(p.price)}{!!p.price && <span> a month</span>}</p>
              <p>{benefits[i]}</p>
              <p>{full(p.credits)} credits{p.price ? " a month" : " to start"}, {p.seats} seats</p>
            </li>
          ))}
        </ul>
      </div>
      <nav aria-label="Free tools" className={`wrap ${styles.tools}`}>
        <h3>Free tools</h3>
        {toolLinks.map(({ href, title }) => <Link key={href} href={href}>{title}<ArrowUpRight size={18} aria-hidden /></Link>)}
      </nav>
    </section>
  );
}

export function Close() {
  return (
    <section aria-labelledby="close-title" className={styles.close}>
      <div className={`wrap ${styles.closeGrid}`}>
        <Heron className={styles.bird} />
        <div>
          <h2 id="close-title">Who’s in your next campaign?</h2>
          <div className={styles.closeActions}>
            <Button asChild size="lg"><Link href="/signup">Start free<GoArrow /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/book-demo">Book a demo</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
