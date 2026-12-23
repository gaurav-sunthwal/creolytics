import type { Metadata } from "next";
import { Faq } from "@/components/marketing/faq";
import { Hero } from "@/components/marketing/home/hero";
import { Scene } from "@/components/marketing/home/scene";
import { Close, Creators, Features, Lookup, Plans, Security } from "@/components/marketing/home/sections";
import styles from "./home.module.css";

export const metadata: Metadata = {
  title: { absolute: "Creolytics | Find Indian creators and compare reel rates" },
  description: "Search Indian creators by industry, compare reel views, engagement and rates, and build a shortlist for your next campaign.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <div className={styles.home}>
      <Hero />
      <Scene />
      <Lookup />
      <Features />
      <Security />
      <Creators />
      <Plans />
      <Faq title="Common questions" />
      <Close />
    </div>
  );
}
