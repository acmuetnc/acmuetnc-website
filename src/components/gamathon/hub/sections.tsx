"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion } from "framer-motion";
import { MessageCircle, Phone } from "lucide-react";
import type { GamathonEventInfo } from "@/data/events";
import { CHAPTER_CONTACT_EMAIL } from "@/data/contact";
import { formatPhoneHref } from "@/data/hierarchy";
import { TextMarquee } from "@/components/ochi/animations";
import { useOchiParallax } from "@/components/ochi/parallax";
import { OchiButton } from "@/components/ochi/rounded-button";
import { GamathonTitle } from "../gamathon-title";
import { getEventDateParts } from "./event-date";

export function GamathonMarquee() {
  const line = (
    <span className="gamathon-climate flex items-center gap-8 pr-8 text-5xl uppercase sm:text-7xl lg:text-8xl">
      <span className="gamathon-sunset-text pb-2">Play to win</span>
      <span className="h-3 w-3 bg-white" />
      <span className="pb-2">Cash prizes</span>
      <span className="h-3 w-3 bg-white" />
    </span>
  );
  return (
    <div aria-hidden="true" className="relative py-10 sm:py-14">
      <TextMarquee baseVelocity={0.8}>{line}</TextMarquee>
    </div>
  );
}

const STEPS = [
  { title: "Register", body: "Pick a game and fill in your details, or your whole squad's." },
  { title: "Pay if it's a paid game", body: "Scan the payment QR and upload your receipt screenshot. Free games skip this step." },
  { title: "Get your pass", body: "Keep your pass serial. Once you're verified, print the pass and make your player photo frame." },
];

export function GamathonSteps() {
  return (
    <section className="ochi-px ochi-py relative z-10 -mt-5 rounded-t-[20px] bg-gradient-to-br from-[#ffc2a9] via-[#ff8fae] to-[#ff5599] text-[#160f45]">
      <h2 className="max-w-4xl text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
        Register online, show up on the day and play for the prize.
      </h2>
      <ol className="mt-12 grid border-t border-[#160f45]/30 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="border-b border-[#160f45]/30 py-6 md:border-b-0 md:border-l md:px-6 md:first:border-l-0 md:first:pl-0">
            <span className="gamathon-climate text-5xl">{i + 1}</span>
            <h3 className="mt-4 text-lg font-extrabold">{step.title}</h3>
            <p className="mt-2 max-w-sm text-sm font-medium leading-relaxed">{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-8 max-w-2xl border-t border-[#160f45]/30 pt-6 text-base font-bold">
        Post your photo frame on LinkedIn or public Instagram. The most-liked post gets free games all day.
      </p>
    </section>
  );
}

const MOMENTS = [
  { n: "30", alt: "Winners receiving their prize", wide: true },
  { n: "20", alt: "Player racing on a PC", wide: false },
  { n: "18", alt: "Human Ludo on the department floor", wide: false },
  { n: "28", alt: "A team at the welcome arch", wide: true },
  { n: "22", alt: "Chess match in progress", wide: false },
  { n: "15", alt: "Table tennis match", wide: false },
  { n: "33", alt: "Prize distribution", wide: true },
  { n: "24", alt: "Ludo table", wide: false },
];

export function GamathonMoments() {
  const ref = useRef<HTMLElement>(null);
  const { y: x, prefersReducedMotion } = useOchiParallax(ref, ["0%", "-40%"]);

  return (
    <section ref={ref} className="ochi-py relative z-10 -mt-5 overflow-hidden rounded-t-[20px] bg-[#24196b]">
      <div className="ochi-px">
        <GamathonTitle
          as="h2"
          text="Last time in the arena"
          className="gamathon-climate pb-2 text-3xl uppercase leading-[1.15] sm:text-5xl"
        />
      </div>
      <div className={`ochi-px mt-10 ${prefersReducedMotion ? "overflow-x-auto" : ""}`}>
        <motion.ul style={{ x }} className="flex w-max gap-4">
          {MOMENTS.map((m) => (
            <li key={m.n} className={`relative h-56 shrink-0 overflow-hidden rounded-[15px] sm:h-80 ${m.wide ? "aspect-[3/2]" : "aspect-[3/4]"}`}>
              <Image src={`/gallery/Gamathon_${m.n}.webp`} alt={m.alt} fill sizes="480px" className="object-cover" />
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}

export function GamathonClosing({ eventInfo }: { eventInfo: GamathonEventInfo }) {
  const date = getEventDateParts(eventInfo);
  const phone = eventInfo.stallsContactPhone;

  return (
    <section className="ochi-px relative z-10 -mt-5 rounded-t-[20px] bg-[#160f45] pb-5">
      {eventInfo.stallsAllowed && (
        <div className="flex flex-col gap-6 border-b border-white/20 py-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="gamathon-climate text-2xl uppercase leading-tight sm:text-4xl">{eventInfo.stallsHeadline}</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">{eventInfo.stallsDescription}</p>
          </div>
          {phone && (
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <a href={`https://wa.me/${phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#24196b] transition-colors hover:bg-[#ffc2a9]">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Book a stall on WhatsApp
              </a>
              <a href={formatPhoneHref(phone)} className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-bold tabular-data transition-colors hover:border-white">
                <Phone className="h-4 w-4" aria-hidden="true" />
                {phone}
              </a>
            </div>
          )}
        </div>
      )}

      <div className="ochi-py grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <GamathonTitle
            as="h2"
            lines={[
              "See you on",
              date ? `${date.day}${date.suffix} ${date.month}` : "game day",
            ]}
            className="gamathon-climate pb-2 text-[8.5vw] uppercase leading-[1.15] sm:text-6xl lg:text-5xl xl:text-7xl"
          />
          <p className="mt-6 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
            Questions about rules, squads or payment? Email{" "}
            <a href={`mailto:${CHAPTER_CONTACT_EMAIL}`} className="font-semibold text-[#ffc2a9] underline">
              {CHAPTER_CONTACT_EMAIL}
            </a>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <OchiButton href="#brackets" title="Register now" variant="arena" />
            {eventInfo.whatsappGroupUrl && (
              <OchiButton href={eventInfo.whatsappGroupUrl} title="Join WhatsApp group" variant="arena-outline" external />
            )}
          </div>
        </div>
        <Image src="/gamathon/hero-hardware.png" alt="Game console, VR headset and controller" width={900} height={862} sizes="(max-width: 1024px) 80vw, 35vw" className="mx-auto h-auto w-full max-w-md drop-shadow-[0_24px_38px_rgba(8,4,32,0.6)]" />
      </div>
    </section>
  );
}
