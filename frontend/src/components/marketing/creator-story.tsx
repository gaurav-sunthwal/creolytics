"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ease, useStill } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { site } from "@/config/site";
import { GoArrow } from "./go-arrow";

export function CreatorStory() {
  const scene = useRef<HTMLDivElement>(null);
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: scene, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
  return (
    <section id="creators" className="grid items-stretch bg-[#e2ebd8] md:grid-cols-2">
      <div ref={scene} className="relative isolate flex min-h-[430px] items-end justify-center overflow-hidden p-5 md:min-h-[580px] md:p-10 lg:min-h-[660px]">
        <motion.div style={still ? undefined : { y }} className="absolute -inset-y-[6%] inset-x-0 -z-10">
          <Image src="/portraits/camera.webp" alt="A creator filming with a handheld camera" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[50%_32%]" />
        </motion.div>
        <div className="relative w-full max-w-lg space-y-2 text-sm lg:text-base" aria-label="Example conversation">
          {!still && (
            <motion.div aria-hidden className="absolute right-0 bottom-2 flex gap-1 rounded-2xl rounded-br-sm bg-[#d3f2bf] px-4 py-3"
              initial={{ opacity: 0 }} whileInView={{ opacity: [0, 1, 1, 0] }} viewport={{ once: true }}
              transition={{ delay: .4, duration: 1.25, times: [0, .1, .9, 1] }}>
              {[0, 1, 2].map(i => (
                <motion.span key={i} className="size-1.5 rounded-full bg-primary" whileInView={{ y: [0, -4, 0] }}
                  viewport={{ once: true }} transition={{ delay: .5 + .12 * i, duration: .45, repeat: 1 }} />
              ))}
            </motion.div>
          )}
          {["Can you film a Hindi travel reel for ₹20,000?", "I can do ₹25,000 with location sound."].map((text,i) => (
            <motion.p key={text} initial={still ? false : { y: 30, opacity: 0, scale: .92 }} whileInView={{ y: 0, scale: 1, opacity: 1 }}
              viewport={{ once: true }} transition={{ duration: still ? 0 : .6, ease, delay: still ? 0 : i * 1.65 }}
              className={`w-fit max-w-[85%] rounded-2xl px-4 py-3 shadow-lift ${i ? "ml-auto rounded-br-sm bg-[#d3f2bf]" : "rounded-bl-sm bg-white"}`}>
              <span className="mb-1 block text-xs font-medium text-primary">{i ? "Creator" : "Sample offer"}</span>{text}
            </motion.p>
          ))}
        </div>
      </div>
      <div className="my-auto max-w-[670px] px-5 py-14 sm:p-12 lg:p-20">
        <h2 className="reveal">Your work.<br /><em>Your rates.</em></h2>
        <p className="mt-6 max-w-md text-lead text-body">Join as a creator, verify your Instagram account and share your rates. Choose paid work, product exchanges or a share of sales.</p>
        <p className="mt-4 max-w-md text-lead text-body">When an offer arrives, review the brief and negotiate the fee before you commit.</p>
        <Button asChild size="lg" className="mt-8"><a href={site.creatorsUrl}>Join as a creator<GoArrow /></a></Button>
      </div>
    </section>
  );
}
