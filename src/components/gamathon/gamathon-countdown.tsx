"use client";

import { useSyncExternalStore } from "react";
import { Clock } from "lucide-react";
import type { GamathonEventInfo } from "@/data/events";
import { emptyGamathonEventInfo } from "@/lib/gamathon-config-types";

function subscribeToSecond(onStoreChange: () => void) {
  const id = window.setInterval(onStoreChange, 1000);
  return () => window.clearInterval(id);
}

function getClientSecondSnapshot(): number {
  return Math.floor(Date.now() / 1000);
}

function getServerSecondSnapshot(): null {
  return null;
}

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLive: boolean;
}

function computeTimeLeft(
  nowSec: number | null,
  targetMs: number
): TimeLeft | null {
  if (nowSec === null || !Number.isFinite(targetMs)) return null;
  const diffSec = Math.floor(targetMs / 1000) - nowSec;
  if (diffSec <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isLive: true };
  }
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return { days, hours, minutes, seconds, isLive: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function GamathonCountdown({
  variant = "hero",
  eventInfo = emptyGamathonEventInfo(),
}: {
  variant?: "hero" | "compact" | "pill";
  eventInfo?: GamathonEventInfo;
}) {
  const nowSec = useSyncExternalStore(
    subscribeToSecond,
    getClientSecondSnapshot,
    getServerSecondSnapshot
  );
  const left = computeTimeLeft(nowSec, Date.parse(eventInfo.targetIso));

  if (variant === "pill") {
    if (!left) return null;
    if (left.isLive) {
      return (
        <span className="hidden xl:inline-flex items-center gap-1 border-l border-white/25 pl-2 font-mono not-italic text-[10px] font-bold uppercase tracking-wider text-[#FFC2A9] tabular-data">
          LIVE
        </span>
      );
    }
    return (
      <span className="hidden xl:inline-flex items-center border-l border-white/25 pl-2 font-mono not-italic text-[11px] font-semibold tracking-tight text-[#FFD6B8] tabular-data">
        {left.days}d {pad2(left.hours)}h {pad2(left.minutes)}m
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <div className="inline-flex flex-wrap items-center gap-2.5 rounded-full border border-[#FF2E88]/45 bg-[#120b38]/90 px-4 py-1.5 text-xs text-white">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#FFD6B8]">
          <Clock className="h-3.5 w-3.5 text-[#FF2E88]" aria-hidden="true" />
          <span>{eventInfo.shortDateLabel}</span>
        </span>
        <span aria-hidden="true" className="text-white/30">
          |
        </span>
        {left?.isLive ? (
          <span className="font-mono font-bold uppercase tracking-wider text-[#34d399]">
            Event Live Now
          </span>
        ) : (
          <span className="font-mono font-bold tracking-tight text-white tabular-data">
            {left
              ? `${pad2(left.days)}d : ${pad2(left.hours)}h : ${pad2(left.minutes)}m : ${pad2(left.seconds)}s`
              : "--d : --h : --m : --s"}
          </span>
        )}
      </div>
    );
  }

  const units = [
    { label: "Days", value: left ? pad2(left.days) : "--" },
    { label: "Hours", value: left ? pad2(left.hours) : "--" },
    { label: "Minutes", value: left ? pad2(left.minutes) : "--" },
    { label: "Seconds", value: left ? pad2(left.seconds) : "--" },
  ];

  return (
    <div
      role="timer"
      aria-label="Time left until Gamathon 4.0"
      className="ochi-px"
    >
      {left?.isLive ? (
        <p className="gamathon-climate flex items-center justify-center gap-3 py-6 text-2xl uppercase sm:text-3xl">
          <span className="h-3 w-3 rounded-full bg-[#34d399] motion-safe:animate-pulse" />
          Gamathon 4.0 is live
        </p>
      ) : (
        <div className="grid grid-cols-4 divide-x divide-white/20">
          {units.map((unit) => (
            <div
              key={unit.label}
              className="flex flex-col items-center gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-center sm:gap-3 sm:py-5"
            >
              <span className="gamathon-climate text-2xl leading-none tabular-data sm:text-4xl lg:text-5xl">
                {unit.value}
              </span>
              <span className="text-xs font-semibold text-[#ffc2a9] sm:text-sm">
                {unit.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
