"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion } from "framer-motion";
import type { ChapterEvent, GamathonEventInfo } from "@/data/events";
import { useOchiParallax } from "@/components/ochi/parallax";
import { OchiButton } from "@/components/ochi/rounded-button";
import { GamathonCountdown } from "../gamathon-countdown";
import { getEventDateParts } from "./event-date";

export function GamathonHero({
  eventInfo,
  tournaments,
}: {
  eventInfo: GamathonEventInfo;
  tournaments: ChapterEvent[];
}) {
  const ref = useRef<HTMLElement>(null);
  const offset = ["start start", "end start"] as ["start start", "end start"];
  const { y: wordY } = useOchiParallax(ref, ["0%", "14%"], offset);
  const { y: gamerY } = useOchiParallax(ref, ["0%", "-6%"], offset);

  const date = getEventDateParts(eventInfo);
  const sponsor = tournaments.find((t) => t.sponsored);
  const isPubg = sponsor?.name.toLowerCase().includes("pubg");
  const freeSponsor = sponsor && !sponsor.feeIsTbd && sponsor.feePkr === 0 ? sponsor : null;

  return (
    <section
      ref={ref}
      className="relative flex min-h-[calc(100svh-68px)] flex-col overflow-hidden lg:min-h-[calc(100svh-74px)]"
    >
      {/* Arrow shards and pixel dots from the event artwork */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <Image src="/gamathon/shard-left.png" alt="" width={90} height={81} className="gm-float absolute left-[1%] top-[48%] hidden w-12 sm:block" />
        <Image src="/gamathon/shard-right.png" alt="" width={90} height={66} className="gm-float absolute right-[4%] top-[58%] w-10 sm:w-14 [animation-delay:-3s]" />
        <span className="absolute left-[7%] top-[11%] h-1.5 w-1.5 bg-white" />
        <span className="absolute left-[60%] top-[62%] hidden h-1.5 w-1.5 bg-white sm:block" />
        <span className="absolute right-[2%] top-[34%] h-1 w-1 bg-white" />
      </div>

      <div className="ochi-px flex min-h-16 items-center justify-between gap-4 border-b border-white/20 py-3">
        <p className="text-xs font-semibold text-white/90 sm:text-base">ACM UET New Campus presents</p>
        {(sponsor?.sponsorLogo || isPubg) && (
          <p className="flex shrink-0 items-center gap-3 text-xs font-semibold text-white/75 sm:gap-5 sm:text-sm">
            <span className="whitespace-nowrap">Powered by</span>
            {sponsor?.sponsorLogo ? (
              <Image src={sponsor.sponsorLogo} alt={`${sponsor.name} sponsor logo`} width={240} height={220} className="h-16 w-auto object-contain sm:h-20" />
            ) : (
              <Image src="/gamathon/pubg-mobile-white.png" alt="PUBG Mobile" width={360} height={268} className="h-9 w-auto sm:h-11" />
            )}
          </p>
        )}
      </div>

      <div className="ochi-px relative flex flex-1 flex-col justify-center py-8 lg:py-6">
        <motion.div style={{ y: wordY }} className="@container relative z-10">
          <h1 className="gamathon-climate uppercase">
            <span className="gm-rise block whitespace-nowrap text-[12cqw] leading-[1.1]">
              <span className="gamathon-sunset-text block">Gamathon</span>
            </span>
            <span className="sr-only"> 4.0</span>
          </h1>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-16">
            <div aria-hidden="true" className="gm-rise relative w-fit [animation-delay:120ms]">
              <span className="gamathon-climate gamathon-sunset-text block text-[30cqw] leading-[1.05] lg:text-[17cqw]">
                4.0
              </span>
              {freeSponsor && (
                <div className="absolute -right-20 -top-1 flex h-24 w-24 items-center justify-center sm:h-32 sm:w-32 lg:-right-12 lg:-top-4">
                  <Image src="/gamathon/sticker-burst.png" alt="" fill sizes="128px" className="object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.4)]" />
                  <span className="relative -rotate-6 text-center text-[#24196b]">
                    <span className="gamathon-climate block text-xs sm:text-base">{freeSponsor.name.split(" ")[0]}</span>
                    <span className="gamathon-script block text-sm sm:text-lg">Free Entry</span>
                  </span>
                </div>
              )}
            </div>

            <div className="gm-rise flex flex-col gap-5 [animation-delay:240ms] lg:max-w-[27rem] lg:pt-[2cqw]">
              <p className="text-2xl font-extrabold leading-tight sm:text-3xl">
                Party Hard, <span className="font-medium italic">Game Harder!</span>
              </p>

              {date && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="gamathon-pill-border">
                    <p className="gamathon-climate rounded-[10px] bg-[#2b1d7a] px-5 py-2 text-2xl uppercase sm:text-3xl">
                      {date.day}
                      <sup className="text-[0.5em]">{date.suffix}</sup> {date.month}
                    </p>
                  </div>
                  <p className="text-sm leading-relaxed text-white/80">
                    <span className="block font-bold text-white">{date.time} onwards</span>
                    <span className="block">{eventInfo.shortVenue || eventInfo.venue}</span>
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <OchiButton href="#brackets" title="Register now" variant="arena" />
                <OchiButton href="/gamathon/status" title="Check pass status" variant="arena-outline" />
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          style={{ y: gamerY }}
          className="pointer-events-none relative -mb-8 ml-auto mt-2 w-[72%] max-w-sm lg:absolute lg:bottom-0 lg:right-0 lg:m-0 lg:w-[18%] lg:max-w-[440px] xl:w-[24%]"
        >
          <Image
            src="/gamathon/vr-gamer.png"
            alt="Player wearing a VR headset and holding a controller"
            width={720}
            height={733}
            priority
            className="h-auto w-full"
          />
        </motion.div>
      </div>

      <div className="relative z-20 border-t border-white/20 bg-[#160f45]/90 pb-5 backdrop-blur-sm">
        <GamathonCountdown variant="hero" eventInfo={eventInfo} />
      </div>
    </section>
  );
}
