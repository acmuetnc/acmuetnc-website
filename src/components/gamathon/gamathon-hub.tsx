"use client";

import { Suspense } from "react";
import type { ChapterEvent, GamathonEventInfo } from "@/data/events";
import { emptyGamathonEventInfo } from "@/lib/gamathon-config-types";
import { GamathonHero } from "./hub/hero";
import { GamathonLineup } from "./hub/lineup";
import { GamathonClosing, GamathonMarquee, GamathonMoments, GamathonSteps } from "./hub/sections";

export function GamathonHub({
  eventInfo = emptyGamathonEventInfo(),
  tournaments = [],
}: {
  eventInfo?: GamathonEventInfo;
  tournaments?: ChapterEvent[];
}) {
  return (
    <>
      <GamathonHero eventInfo={eventInfo} tournaments={tournaments} />
      <GamathonMarquee />
      <Suspense fallback={<div className="py-20 text-center text-sm text-white/70">Loading games…</div>}>
        <GamathonLineup eventInfo={eventInfo} tournaments={tournaments} />
      </Suspense>
      <GamathonSteps />
      <GamathonMoments />
      <GamathonClosing eventInfo={eventInfo} />
    </>
  );
}
