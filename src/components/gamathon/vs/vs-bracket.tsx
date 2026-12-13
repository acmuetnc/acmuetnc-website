"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Play,
  SlidersHorizontal,
  Trophy,
} from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import BlurText from "@/components/reactbits/BlurText";
import ElectricBorder from "@/components/reactbits/ElectricBorder";
import LightRays from "@/components/reactbits/LightRays";
import ShinyText from "@/components/reactbits/ShinyText";
import SpotlightCard from "@/components/reactbits/SpotlightCard";
import type { GamathonEventInfo } from "@/data/events";
import {
  isNamedPlayer,
  resolveGameOption,
  type TournamentMatch,
  type TournamentState,
  type VsGameOption,
} from "./types";

interface VsBracketProps {
  tournament: TournamentState;
  games: VsGameOption[];
  activeMatchId: string;
  eventInfo: GamathonEventInfo;
  onLaunchMatch: (matchId: string) => void;
  onOpenSetup: () => void;
  onCopyTournamentLink: () => Promise<boolean>;
}

function MatchCard({
  match,
  game,
  isActive,
  onLaunch,
}: {
  match: TournamentMatch;
  game: VsGameOption;
  isActive: boolean;
  onLaunch: () => void;
}) {
  const canLaunch =
    isNamedPlayer(match.p1.name) && isNamedPlayer(match.p2.name);
  const isCompleted = match.status === "completed";
  const isReady = match.status === "ready";

  const p1Won = match.winner === "p1";
  const p2Won = match.winner === "p2";

  const spotlightColor = isReady
    ? "rgba(255, 46, 136, 0.34)"
    : isCompleted
      ? "rgba(56, 189, 248, 0.24)"
      : "rgba(255, 194, 169, 0.14)";

  return (
    <button
      type="button"
      disabled={!canLaunch}
      onClick={onLaunch}
      className={`group relative block w-full text-left transition-transform duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] ${
        canLaunch
          ? "cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]"
          : "cursor-default opacity-65"
      }`}
    >
      <SpotlightCard
        spotlightColor={spotlightColor}
        intensity={isReady ? 0.55 : 0.35}
        borderGlow={isReady ? 0.75 : 0.4}
        spotlightSize={280}
        className={`!rounded-xl !p-0 backdrop-blur-md ${
          isActive
            ? "ring-1 ring-[#ffc2a9]/70"
            : isReady
              ? "ring-1 ring-[#ff2e88]/45"
              : ""
        }`}
        style={
          {
            "--spotlight-card-surface": "rgba(18, 11, 59, 0.92)",
            "--spotlight-card-border": isReady
              ? "rgba(255, 46, 136, 0.48)"
              : "rgba(255, 255, 255, 0.14)",
          } as CSSProperties
        }
      >
        {/* Card header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0b0726]/85 px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-mono text-[11px] font-bold text-[#ffc2a9]">
              {match.round}
            </span>
            <span className="text-[11px] font-semibold text-white/45">
              {game.name}
            </span>
          </div>

          {isReady ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ff2e88] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-[0_4px_12px_rgba(255,46,136,0.45)]">
              <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
              Start
            </span>
          ) : isCompleted ? (
            <span className="font-mono text-[10px] font-bold text-[#34d399]">
              Done
            </span>
          ) : (
            <span className="font-mono text-[10px] font-semibold text-white/45">
              Waiting
            </span>
          )}
        </div>

        {/* P1 row */}
        <div
          className={`flex items-center justify-between gap-3 border-l-[3px] px-3.5 py-2.5 ${
            p1Won
              ? "border-[#ff2e88] bg-[#ff2e88]/18"
              : p2Won
                ? "border-white/15 opacity-55"
                : "border-[#ff2e88]"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {match.p1.seed && (
              <span className="font-mono text-[10px] font-bold text-[#ffc2a9]/80 tabular-data">
                {match.p1.seed}
              </span>
            )}
            <span
              className={`truncate text-sm font-extrabold ${
                isNamedPlayer(match.p1.name)
                  ? "text-white"
                  : "italic text-white/35"
              }`}
            >
              {match.p1.name}
            </span>
          </div>
          <span
            className={`shrink-0 font-mono text-sm font-extrabold tabular-data ${
              p1Won ? "text-[#ffc2a9]" : "text-white/65"
            }`}
          >
            {isCompleted || match.score1 > 0 || match.score2 > 0
              ? match.score1
              : "–"}
          </span>
        </div>

        <div className="h-px bg-white/10" />

        {/* P2 row */}
        <div
          className={`flex items-center justify-between gap-3 border-l-[3px] px-3.5 py-2.5 ${
            p2Won
              ? "border-[#38bdf8] bg-[#3b82f6]/18"
              : p1Won
                ? "border-white/15 opacity-55"
                : "border-[#38bdf8]"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {match.p2.seed && (
              <span className="font-mono text-[10px] font-bold text-[#93c5fd]/80 tabular-data">
                {match.p2.seed}
              </span>
            )}
            <span
              className={`truncate text-sm font-extrabold ${
                isNamedPlayer(match.p2.name)
                  ? "text-white"
                  : "italic text-white/35"
              }`}
            >
              {match.p2.name}
            </span>
          </div>
          <span
            className={`shrink-0 font-mono text-sm font-extrabold tabular-data ${
              p2Won ? "text-[#93c5fd]" : "text-white/65"
            }`}
          >
            {isCompleted || match.score1 > 0 || match.score2 > 0
              ? match.score2
              : "–"}
          </span>
        </div>
      </SpotlightCard>
    </button>
  );
}

export function VsBracket({
  tournament,
  games,
  activeMatchId,
  eventInfo,
  onLaunchMatch,
  onOpenSetup,
  onCopyTournamentLink,
}: VsBracketProps) {
  const [copied, setCopied] = useState(false);

  const primaryGame = resolveGameOption(games, tournament.gameSlug);
  const nextReadyMatch =
    tournament.matches.find((m) => m.status === "ready") ??
    tournament.matches[0];

  const venueText =
    eventInfo.shortVenue || eventInfo.venue || "Dept. of CS · UET New Campus";

  const roundColumns: {
    roundIndex: number;
    label: string;
    matches: TournamentMatch[];
  }[] = [];
  const byRound = new Map<number, TournamentMatch[]>();
  for (const m of tournament.matches) {
    const arr = byRound.get(m.roundIndex) ?? [];
    arr.push(m);
    byRound.set(m.roundIndex, arr);
  }
  const sortedIndices = Array.from(byRound.keys()).sort((a, b) => a - b);
  for (const idx of sortedIndices) {
    const list = (byRound.get(idx) ?? []).sort(
      (a, b) => a.slotIndex - b.slotIndex
    );
    roundColumns.push({
      roundIndex: idx,
      label: list[0]?.round ?? `Round ${idx + 1}`,
      matches: list,
    });
  }

  const isEliminationTree =
    tournament.mode === "bracket" && roundColumns.length > 1;

  const handleCopy = async () => {
    const ok = await onCopyTournamentLink();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="relative flex min-h-svh w-full flex-col overflow-hidden bg-[#0a0624] text-white">
        {/* Atmospheric game cover + React Bits WebGL LightRays */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
          <Image
            src={primaryGame.image}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-[0.14] saturate-150"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 20% 20%, rgba(255,46,136,0.28) 0%, rgba(36,25,107,0.72) 45%, rgba(10,6,36,0.96) 100%)",
            }}
          />
          <div className="absolute inset-0 mix-blend-screen">
            <LightRays
              raysOrigin="top-center"
              raysColor="#ff2e88"
              raysSpeed={0.8}
              lightSpread={1.25}
              rayLength={1.65}
              pulsating
              followMouse={false}
              clickPulse={false}
              opacity={0.34}
              maxDevicePixelRatio={1}
            />
          </div>
          <div className="gamathon-vs-scanlines absolute inset-0" />
        </div>

        {/* TOP BROADCAST HEADER */}
        <header className="relative z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/15 bg-[#0b0726]/92 px-4 backdrop-blur-md sm:px-8 lg:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
            style={{
              background:
                "linear-gradient(90deg, #ffc2a9 0%, #ff2e88 45%, #7938b9 72%, #38bdf8 100%)",
            }}
          />

          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link
              href="/gamathon"
              aria-label="Back to Gamathon 4.0"
              className="gamathon-vs-control-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <AcmLogo
              variant="mono-white"
              className="h-7 w-auto shrink-0 sm:h-8"
            />
            <div className="hidden items-center gap-2 sm:flex">
              <ShinyText
                text="Gamathon"
                color="#ffffff"
                shineColor="#ffc2a9"
                speed={3.2}
                className="text-sm font-extrabold italic tracking-tight"
              />
              <span className="rounded-full bg-[#ff2e88] px-2 py-0.5 font-mono text-[11px] font-bold leading-none text-white tabular-data">
                4.0
              </span>
            </div>
          </div>

          {/* Centered Chamfered Broadcast Bug */}
          <div className="gamathon-vs-scorebug absolute left-1/2 top-0 hidden h-[calc(100%+10px)] -translate-x-1/2 items-center gap-3.5 border-b border-white/20 bg-[#150d47] px-9 shadow-[0_14px_32px_rgba(6,3,24,0.85)] md:flex">
            <span className="text-sm font-extrabold text-white lg:text-base">
              {tournament.title}
            </span>
            <span aria-hidden="true" className="h-4 w-px bg-white/25" />
            <ShinyText
              text={primaryGame.name}
              color="#ffc2a9"
              shineColor="#ffffff"
              speed={2.8}
              className="text-sm font-bold"
            />
            <span aria-hidden="true" className="h-4 w-px bg-white/25" />
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs font-bold text-white/90 tabular-data">
              BO{tournament.bestOf}
            </span>
          </div>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="gamathon-vs-control-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3.5 text-xs font-bold text-white hover:border-[#ffc2a9] hover:text-[#ffc2a9]"
            >
              {copied ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-[#34d399]"
                    aria-hidden="true"
                  />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Copy link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenSetup}
              className="gamathon-vs-control-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3.5 text-xs font-bold text-white hover:border-white"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Setup</span>
            </button>

            {nextReadyMatch && isNamedPlayer(nextReadyMatch.p1.name) && (
              <button
                type="button"
                onClick={() => onLaunchMatch(nextReadyMatch.id)}
                className="gamathon-vs-control-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#ff2e88] px-4 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(255,46,136,0.45)] hover:bg-[#ff4697]"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Start match</span>
              </button>
            )}
          </div>
        </header>

        {/* MAIN BRACKET STAGE */}
        <div className="relative z-10 flex flex-1 flex-col justify-center overflow-x-auto px-5 py-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-8 lg:px-12">
          <div className="mx-auto w-full max-w-[1440px]">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <BlurText
                  key={tournament.title}
                  text={tournament.title.toUpperCase()}
                  animateBy="words"
                  effect="focus"
                  trigger="load"
                  delay={60}
                  stepDuration={0.35}
                  color="#ffc2a9"
                  className="gamathon-climate pb-1 text-3xl uppercase leading-[1.1] drop-shadow-[0_6px_0_rgba(18,11,59,0.9)] sm:text-5xl"
                />
                <p className="mt-1.5 text-sm font-semibold text-white/75">
                  Click any ready match to launch the Player vs Player broadcast
                  intro.
                </p>
              </div>

              {tournament.champion && (
                <ElectricBorder
                  color="#ffc2a9"
                  glowColor="#ff2e88"
                  speed={1.2}
                  chaos={0.18}
                  borderRadius={16}
                  interactive={false}
                >
                  <div className="flex items-center gap-3 rounded-2xl bg-[#1a1052]/95 px-5 py-3 shadow-[0_14px_34px_rgba(6,3,24,0.65)]">
                    <Trophy
                      className="h-6 w-6 text-[#ffc2a9]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-mono text-[11px] font-bold text-[#ffc2a9]">
                        Tournament Champion
                      </p>
                      <p className="text-xl font-extrabold text-white">
                        {tournament.champion}
                      </p>
                    </div>
                  </div>
                </ElectricBorder>
              )}
            </div>

            {isEliminationTree ? (
              <div className="grid auto-cols-[minmax(260px,1fr)] grid-flow-col gap-6 pb-4 lg:gap-8">
                {roundColumns.map((col) => (
                  <div key={col.roundIndex} className="flex flex-col">
                    <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-2">
                      <h2 className="text-sm font-extrabold text-[#ffc2a9]">
                        {col.label}
                      </h2>
                      <span className="font-mono text-xs font-bold text-white/50 tabular-data">
                        {col.matches.length}{" "}
                        {col.matches.length === 1 ? "match" : "matches"}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-around gap-4">
                      {col.matches.map((m) => (
                        <MatchCard
                          key={m.id}
                          match={m}
                          game={resolveGameOption(games, m.gameSlug)}
                          isActive={m.id === activeMatchId}
                          onLaunch={() => onLaunchMatch(m.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}

                {/* Champion Column wrapped in React Bits ElectricBorder */}
                <div className="flex flex-col">
                  <div className="mb-4 flex items-center justify-between border-b border-white/15 pb-2">
                    <h2 className="text-sm font-extrabold text-[#ffc2a9]">
                      Champion
                    </h2>
                  </div>
                  <div className="flex flex-1 flex-col justify-center">
                    <ElectricBorder
                      color={tournament.champion ? "#ffc2a9" : "#7938b9"}
                      glowColor="#ff2e88"
                      speed={tournament.champion ? 1.25 : 0.65}
                      chaos={tournament.champion ? 0.22 : 0.08}
                      strands={tournament.champion ? 2 : 1}
                      arcs={tournament.champion ? 3 : 0}
                      intensity={tournament.champion ? 1.15 : 0.45}
                      borderRadius={16}
                      interactive={false}
                    >
                      <div
                        className={`flex flex-col items-center justify-center rounded-2xl px-5 py-8 text-center backdrop-blur-md ${
                          tournament.champion
                            ? "bg-gradient-to-b from-[#ff2e88]/25 to-[#150d47]/95"
                            : "bg-[#120b3b]/80"
                        }`}
                      >
                        <Trophy
                          className={`h-10 w-10 ${
                            tournament.champion
                              ? "text-[#ffc2a9]"
                              : "text-white/30"
                          }`}
                          aria-hidden="true"
                        />
                        <p className="mt-3 font-mono text-[11px] font-bold text-[#ffc2a9]">
                          Gamathon 4.0
                        </p>
                        <p
                          className={`mt-1 text-2xl font-extrabold ${
                            tournament.champion
                              ? "text-white"
                              : "italic text-white/35"
                          }`}
                        >
                          {tournament.champion || "TBD"}
                        </p>
                      </div>
                    </ElectricBorder>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tournament.matches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    game={resolveGameOption(games, m.gameSlug)}
                    isActive={m.id === activeMatchId}
                    onLaunch={() => onLaunchMatch(m.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM STADIUM TICKER RIBBON */}
        <footer className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-t border-white/70 bg-[#edebf4] px-5 text-[#24196b] sm:h-16 sm:px-8 lg:px-12">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <AcmLogo
              variant="color-dark-text"
              className="h-7 w-auto shrink-0 sm:h-9"
            />
            <div className="hidden min-w-0 leading-tight sm:block">
              <p className="truncate text-xs font-extrabold text-[#24196b] sm:text-sm">
                @acmuetnewcampus
              </p>
              <p className="font-mono text-[11px] font-bold text-[#d81b6a]">
                #Gamathon4 #ACMUETNC
              </p>
            </div>
          </div>

          <p className="hidden truncate text-xs font-bold text-[#24196b]/75 md:block">
            {venueText}
          </p>

          <div className="text-right leading-tight">
            <p className="text-xs font-extrabold tracking-tight text-[#24196b] sm:text-sm lg:text-base">
              gamathon.acmuetnc.tech
            </p>
            <p className="font-mono text-[11px] font-bold text-[#d81b6a]">
              Live tournament bracket
            </p>
          </div>
        </footer>
      </div>
  );
}
