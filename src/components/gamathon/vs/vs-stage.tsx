"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import gsap from "gsap";
import { Trophy } from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import BlurText from "@/components/reactbits/BlurText";
import Counter from "@/components/reactbits/Counter";
import ElectricBorder from "@/components/reactbits/ElectricBorder";
import LightRays from "@/components/reactbits/LightRays";
import LightTunnel from "@/components/reactbits/LightTunnel";
import Lightning from "@/components/reactbits/Lightning";
import PrismaticBurst from "@/components/reactbits/PrismaticBurst";
import ShinyText from "@/components/reactbits/ShinyText";
import type { GamathonEventInfo } from "@/data/events";
import { Chevrons, Confetti, SIDE, Ticker, WordWall } from "./vs-fx";
import { NameLockup, PlayerCard } from "./vs-player-card";
import { CURTAIN_CLEAR, CURTAIN_COVER, useVsCurtain } from "./vs-curtain";
import { VsWalkout } from "./vs-walkout";
import {
  type StagePhase,
  type TournamentMatch,
  type VsGameOption,
} from "./types";

interface VsStageProps {
  match: TournamentMatch;
  game: VsGameOption;
  tournamentTitle: string;
  isTournament: boolean;
  upNextLabel: string | null;
  eventInfo: GamathonEventInfo;
  playNonce: number;
  countdownNonce: number;
  phase: StagePhase;
  showWalkout: boolean;
  onPhaseChange: (phase: StagePhase) => void;
  onWalkoutHandoff: () => void;
  onWalkoutComplete: () => void;
  cleanStage: boolean;
  isGrandFinalWinner: boolean;
}

const PERSPECTIVE_GRID_LINES: readonly [number, number, number, number][] = [
  [0, 140, 1440, 80],
  [0, 290, 1440, 230],
  [0, 440, 1440, 390],
  [0, 590, 1440, 550],
  [0, 740, 1440, 710],
  [180, 0, 120, 900],
  [360, 0, 310, 900],
  [540, 0, 500, 900],
  [720, 0, 695, 900],
  [900, 0, 890, 900],
  [1080, 0, 1085, 900],
  [1260, 0, 1285, 900],
];

function SeriesPips({
  score,
  winsNeeded,
  side,
}: {
  score: number;
  winsNeeded: number;
  side: "p1" | "p2";
}) {
  if (winsNeeded <= 1) return null;
  const activeColor =
    side === "p1"
      ? "bg-[#ff2e88] shadow-[0_0_12px_rgba(255,46,136,0.75)]"
      : "bg-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.75)]";

  return (
    <div
      className={`flex items-center gap-1.5 ${side === "p2" ? "flex-row-reverse" : ""}`}
      aria-label={`${score} of ${winsNeeded} wins`}
    >
      {Array.from({ length: winsNeeded }).map((_, i) => (
        <span
          key={i}
          className={`h-[1.4vh] w-[2.4vw] -skew-x-12 rounded-[2px] transition-colors duration-200 ${
            i < score ? activeColor : "bg-white/18"
          }`}
        />
      ))}
    </div>
  );
}

export function VsStage({
  match,
  game,
  tournamentTitle,
  isTournament,
  upNextLabel,
  eventInfo,
  playNonce,
  countdownNonce,
  phase,
  showWalkout,
  onPhaseChange,
  onWalkoutHandoff,
  onWalkoutComplete,
  isGrandFinalWinner,
}: VsStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const curtain = useVsCurtain();
  const countdownOverlayRef = useRef<HTMLDivElement | null>(null);
  const countdownStepRef = useRef<HTMLDivElement | null>(null);
  const introTlRef = useRef<gsap.core.Timeline | null>(null);
  const countdownTlRef = useRef<gsap.core.Timeline | null>(null);

  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const showWalkoutRef = useRef(showWalkout);
  useEffect(() => {
    showWalkoutRef.current = showWalkout;
  }, [showWalkout]);

  // A finished match opens straight on the result, with no walkout to wait for.
  const winnerRef = useRef(match.winner);
  useEffect(() => {
    winnerRef.current = match.winner;
  }, [match.winner]);

  const onPhaseChangeRef = useRef(onPhaseChange);
  useEffect(() => {
    onPhaseChangeRef.current = onPhaseChange;
  }, [onPhaseChange]);

  const battleCryRef = useRef(game.battleCry);
  useEffect(() => {
    battleCryRef.current = game.battleCry;
  }, [game.battleCry]);

  const [countdownLabel, setCountdownLabel] = useState<string>("3");
  const [countdownAccent, setCountdownAccent] = useState<"num" | "go">("num");

  const p1Name = match.p1.name.trim() || "Player 1";
  const p2Name = match.p2.name.trim() || "Player 2";
  const winsNeeded = Math.ceil(match.bestOf / 2);
  const showSeries = match.bestOf > 1 || match.score1 > 0 || match.score2 > 0;

  const venueText =
    eventInfo.shortVenue || eventInfo.venue || "Dept. of CS · UET New Campus";

  const winnerName =
    match.winner === "p1" ? p1Name : match.winner === "p2" ? p2Name : null;

  // VS playing-screen reveal timeline. Stays paused during Walkout -> Countdown,
  // then plays smoothly as the countdown's final battle cry clears into live play.
  useEffect(() => {
    const root = stageRef.current;
    if (!root) return;

    countdownTlRef.current?.kill();
    countdownTlRef.current = null;
    introTlRef.current?.kill();
    introTlRef.current = null;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);

      const header = q("[data-vs-header]");
      const scorebug = q("[data-vs-scorebug]");
      const backdrops = [...q("[data-vs-p1-backdrop]"), ...q("[data-vs-p2-backdrop]")];
      const p1Plate = q("[data-vs-p1-plate]");
      const p2Plate = q("[data-vs-p2-plate]");
      const p1Items = q("[data-vs-p1-item]");
      const p2Items = q("[data-vs-p2-item]");
      const rift = q("[data-vs-rift]");
      const vsShield = q("[data-vs-shield]");
      const vsText = q("[data-vs-text]");
      const shardL = q("[data-vs-shard-left]");
      const shardR = q("[data-vs-shard-right]");
      const sticker = q("[data-vs-sticker]");
      const ribbon = q("[data-vs-ribbon]");

      // A finished match has no walkout/countdown, so its chrome appears right away.
      const waitForGameStart = !winnerRef.current && showWalkoutRef.current;

      if (prefersReducedMotion) {
        gsap.set(
          [
            header,
            scorebug,
            backdrops,
            p1Plate,
            p2Plate,
            p1Items,
            p2Items,
            rift,
            vsShield,
            vsText,
            shardL,
            shardR,
            sticker,
            ribbon,
          ],
          { clearProps: "transform" }
        );

        const reducedTl = gsap.timeline({
          paused: waitForGameStart,
        });

        reducedTl
          .fromTo(
            [header, scorebug, rift],
            { opacity: 0 },
            { opacity: 1, duration: 0.28, ease: "power2.out" }
          )
          .fromTo(
            [
              p1Plate,
              p2Plate,
              p1Items,
              p2Items,
              vsShield,
              vsText,
              sticker,
              shardL,
              shardR,
              ribbon,
            ],
            { opacity: 0 },
            { opacity: 1, duration: 0.26, stagger: 0.025, ease: "power2.out" },
            0.12
          );

        introTlRef.current = reducedTl;
        return;
      }

      // Start positions (transform & opacity only)
      gsap.set(header, { opacity: 0, yPercent: -100 });
      gsap.set(scorebug, { opacity: 0, yPercent: -120 });
      gsap.set(backdrops, { scale: 1.08, opacity: 0.4 });
      gsap.set(p1Plate, { opacity: 0, xPercent: -24 });
      gsap.set(p2Plate, { opacity: 0, xPercent: 24 });
      gsap.set(p1Items, { opacity: 0, x: -34 });
      gsap.set(p2Items, { opacity: 0, x: 34 });
      gsap.set(rift, { opacity: 0, scaleY: 0.12, transformOrigin: "50% 50%" });
      gsap.set(vsShield, { opacity: 0, scale: 1.2 });
      gsap.set(vsText, { opacity: 0, scale: 1.2 });
      gsap.set(shardL, { opacity: 0, x: -140, y: 20 });
      gsap.set(shardR, { opacity: 0, x: 140, y: -20 });
      gsap.set(sticker, { opacity: 0, scale: 0.9, rotate: -7 });
      gsap.set(ribbon, { opacity: 0, yPercent: 100 });

      // One easing family throughout: everything decelerates into place, nothing overshoots.
      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
        paused: waitForGameStart,
      });

      tl.to(backdrops, { scale: 1, opacity: 1, duration: 1.1, ease: "power2.out" }, 0)
        // Broadcast chrome
        .to(header, { opacity: 1, yPercent: 0, duration: 0.48 }, 0.08)
        .to(scorebug, { opacity: 1, yPercent: 0, duration: 0.48 }, 0.14)
        .to(rift, { opacity: 1, scaleY: 1, duration: 0.5 }, 0.14)
        // Both players converge into the live VS playing screen
        .to(p1Plate, { opacity: 1, xPercent: 0, duration: 0.56 }, 0.16)
        .to(p1Items, { opacity: 1, x: 0, duration: 0.48, stagger: 0.06 }, 0.28)
        .to(p2Plate, { opacity: 1, xPercent: 0, duration: 0.56 }, 0.22)
        .to(p2Items, { opacity: 1, x: 0, duration: 0.48, stagger: 0.06 }, 0.34)
        // Gamathon shards converge, then the VS mark settles between the players
        .to(shardL, { opacity: 0.96, x: 0, y: 0, duration: 0.55 }, 0.52)
        .to(shardR, { opacity: 0.96, x: 0, y: 0, duration: 0.55 }, 0.56)
        .to(vsShield, { opacity: 1, scale: 1, duration: 0.48 }, 0.54)
        .to(vsText, { opacity: 1, scale: 1, duration: 0.48 }, 0.56)
        .to(sticker, { opacity: 1, scale: 1, duration: 0.46 }, 0.72)
        .to(ribbon, { opacity: 1, yPercent: 0, duration: 0.46 }, 0.76);

      introTlRef.current = tl;
    }, root);

    return () => {
      introTlRef.current?.kill();
      ctx.revert();
    };
  }, [playNonce, match.id]);

  // Safeguard: whenever we enter live play (or winner view) directly — e.g. skipping
  // countdown with Esc or hitting Rematch — ensure the VS stage timeline has played.
  useEffect(() => {
    if (phase === "live" || phase === "lockup" || Boolean(winnerName)) {
      const tl = introTlRef.current;
      if (tl && tl.paused() && tl.progress() < 1) {
        tl.play();
      }
    }
  }, [phase, winnerName]);

  // Match-Start 3-2-1-GO Countdown Sequence -> transitions seamlessly into the live VS playing screen
  useEffect(() => {
    if (phase !== "countdown" || countdownNonce === 0) {
      countdownTlRef.current?.kill();
      countdownTlRef.current = null;
      return;
    }

    const stepNode = countdownStepRef.current;
    const overlayNode = countdownOverlayRef.current;
    if (!stepNode) return;

    countdownTlRef.current?.kill();

    if (overlayNode) {
      gsap.set(overlayNode, { opacity: 1, scale: 1 });
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Let the curtain start opening before "3" lands, whether we came from the
    // walkout or straight from live play.
    const startOffset = prefersReducedMotion ? 0 : 0.24;

    const tl = gsap.timeline({
      onComplete: () => {
        onPhaseChangeRef.current("live");
      },
    });

    const steps: readonly (3 | 2 | 1)[] = [3, 2, 1];

    steps.forEach((num, idx) => {
      const at = startOffset + idx * 0.88;
      tl.call(
        () => {
          setCountdownAccent("num");
          setCountdownLabel(String(num));
        },
        undefined,
        at
      );

      if (prefersReducedMotion) {
        tl.fromTo(
          stepNode,
          { opacity: 0 },
          { opacity: 1, duration: 0.18, ease: "power2.out" },
          at + 0.02
        ).to(stepNode, { opacity: 0, duration: 0.16 }, at + 0.68);
      } else {
        tl.fromTo(
          stepNode,
          { opacity: 0, scale: 1.2 },
          { opacity: 1, scale: 1, duration: 0.3, ease: "power3.out" },
          at + 0.02
        ).to(
          stepNode,
          { opacity: 0, scale: 0.96, duration: 0.18, ease: "power2.in" },
          at + 0.68
        );
      }
    });

    const goAt = startOffset + steps.length * 0.88;
    tl.call(
      () => {
        setCountdownAccent("go");
        setCountdownLabel(battleCryRef.current || "PLAY!");
      },
      undefined,
      goAt
    );

    const exitAt = goAt + 1.05;

    if (prefersReducedMotion) {
      tl.fromTo(
        stepNode,
        { opacity: 0 },
        { opacity: 1, duration: 0.2, ease: "power2.out" },
        goAt + 0.02
      );
    } else {
      tl.fromTo(
        stepNode,
        { opacity: 0, scale: 1.2 },
        { opacity: 1, scale: 1, duration: 0.35, ease: "power3.out" },
        goAt + 0.02
      );
    }

    // Hand over to the live VS screen: the curtain closes over the countdown, the
    // countdown goes away and the live stage starts building underneath, then the
    // curtain opens on it. It is the same sweep as every other transition.
    const playLiveIntro = () => {
      const introTl = introTlRef.current;
      if (introTl && introTl.paused() && introTl.progress() < 1) {
        introTl.play(0);
      }
    };

    if (prefersReducedMotion) {
      tl.call(playLiveIntro, undefined, exitAt);
      if (overlayNode) {
        tl.to(
          overlayNode,
          { opacity: 0, duration: 0.24, ease: "power2.out" },
          exitAt
        );
      }
    } else {
      const sweepAt = goAt + 0.7;
      const coverAt = sweepAt + CURTAIN_COVER;
      tl.call(() => curtain.sweep(undefined, { soft: true }), undefined, sweepAt)
        .call(
          () => {
            if (overlayNode) gsap.set(overlayNode, { opacity: 0 });
            playLiveIntro();
          },
          undefined,
          coverAt
        )
        // Keeps the timeline (and so the switch to "live") until the curtain has cleared.
        .to({}, { duration: CURTAIN_CLEAR }, coverAt);
    }

    countdownTlRef.current = tl;

    return () => {
      tl.kill();
    };
  }, [phase, countdownNonce, curtain]);

  const isCountdown = phase === "countdown" && !winnerName;
  const isWinnerOverlay = Boolean(winnerName);
  // 3-2-1 is the biggest type on the stage, so it takes the Gamathon face. That
  // face is ~0.95em per glyph, so the battle cry is sized to always fit.
  const countdownFontSize =
    countdownAccent === "go"
      ? `min(24vh, ${(88 / (Math.max(3, countdownLabel.length) * 0.95)).toFixed(2)}vw)`
      : "52vh";
  const headline = [
    game.name,
    match.round || "Showdown",
    `Best of ${match.bestOf}`,
    "Gamathon 4.0",
    "ACM UET New Campus",
  ];

  return (
    <div
      ref={stageRef}
      className="relative flex h-svh w-full flex-col overflow-hidden bg-[#0a0624] text-white select-none"
    >
        {showWalkout && !winnerName && (
          <VsWalkout
            key={`walkout-${playNonce}-${match.id}`}
            match={match}
            game={game}
            p1Name={p1Name}
            p2Name={p2Name}
            onHandoff={onWalkoutHandoff}
            onComplete={onWalkoutComplete}
          />
        )}

        {/* ================= FULL-BLEED 3-2-1-GO COUNTDOWN SCREEN ================= */}
        {isCountdown && (
          <div
            ref={countdownOverlayRef}
            role="status"
            aria-live="assertive"
            className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#0b0726] px-4 will-change-transform"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-90">
              <LightTunnel
                cableColor="#7938b9"
                pulseColor="#ff2e88"
                speed={0.8}
                pulseSpeed={4}
                mouseInteraction={false}
                clickSurge={false}
                dpr={1}
              />
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 -skew-y-1 bg-[#ff2e88] py-1">
              <Ticker items={headline} speed={140} className="gm-condensed text-[4.5vh] text-white" />
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 skew-y-1 bg-[#2563eb] py-1">
              <Ticker items={headline} speed={140} direction="right" className="gm-condensed text-[4.5vh] text-white" />
            </div>

            <div className="pointer-events-none absolute inset-x-[3vw] bottom-[13vh] flex items-end justify-between gap-8">
              <div className="max-w-[36vw]">
                <NameLockup side="p1" name={p1Name} maxVw={6} maxVh={11} widthVw={32} />
              </div>
              <div className="max-w-[36vw]">
                <NameLockup side="p2" name={p2Name} maxVw={6} maxVh={11} widthVw={32} />
              </div>
            </div>

            <div className="relative flex items-center justify-center">
              <div ref={countdownStepRef} className="will-change-transform">
                <span
                  className="gm-gamathon gamathon-sunset-text block px-[0.1em] text-center leading-none"
                  style={{ fontSize: countdownFontSize }}
                >
                  {countdownLabel}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="relative flex h-full w-full flex-col">
          {/* TOP ESPORTS BROADCAST RAIL + CENTERED SCOREBUG */}
          <header
            data-vs-header=""
            className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/15 bg-[#0b0726] px-4 sm:h-20 sm:px-8 lg:px-12"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
              style={{
                background:
                  "linear-gradient(90deg, #ffc2a9 0%, #ff2e88 45%, #7938b9 72%, #38bdf8 100%)",
              }}
            />

            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <AcmLogo
                variant="mono-white"
                className="h-7 w-auto shrink-0 sm:h-8"
              />
              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-white/20 sm:block"
              />
              <div className="hidden items-center gap-2 sm:flex">
                <ShinyText
                  text="Gamathon"
                  color="#ffffff"
                  shineColor="#ffc2a9"
                  speed={3.2}
                  glow={0.3}
                  className="text-sm font-extrabold italic tracking-tight"
                />
                <span className="rounded-full bg-[#ff2e88] px-2 py-0.5 font-mono text-[11px] font-bold leading-none text-white tabular-data">
                  4.0
                </span>
              </div>
            </div>

            {/* Center: EA Sports Chamfered Broadcast Scorebug with React Bits ShinyText */}
            <div
              data-vs-scorebug=""
              className="gamathon-vs-scorebug absolute left-1/2 top-0 hidden h-[calc(100%+10px)] -translate-x-1/2 items-center gap-3.5 border-b border-white/20 bg-[#150d47] px-9 shadow-[0_14px_32px_rgba(6,3,24,0.85)] md:flex will-change-transform"
            >
              <span className="gm-condensed text-2xl tracking-wide text-white lg:text-4xl">
                {game.name}
              </span>
              {match.round && (
                <>
                  <span aria-hidden="true" className="h-4 w-px bg-white/25" />
                  <ShinyText
                    text={match.round}
                    color="#ffc2a9"
                    shineColor="#ffffff"
                    speed={2.8}
                    glow={0.35}
                    className="gm-condensed text-2xl lg:text-4xl"
                  />
                </>
              )}
              <span aria-hidden="true" className="h-4 w-px bg-white/25" />
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-xs font-bold text-white/90 tabular-data">
                BO{match.bestOf}
              </span>
            </div>

            {/* Mobile inline match title */}
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <span className="truncate text-sm font-extrabold text-white">
                {game.name}
              </span>
              {match.round && (
                <span className="truncate text-xs font-bold text-[#ffc2a9]">
                  {match.round}
                </span>
              )}
            </div>

            <div className="hidden items-center gap-3 md:flex">
              {isTournament && tournamentTitle && (
                <span className="max-w-[200px] truncate text-xs font-bold text-white/75 lg:max-w-[260px]">
                  {tournamentTitle}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold ${
                  winnerName
                    ? "border-[#fdb913]/60 bg-[#fdb913]/15 text-[#fde68a]"
                    : phase === "live"
                      ? "border-[#10b981]/60 bg-[#10b981]/18 text-[#a7f3d0]"
                      : "border-[#ff2e88]/50 bg-[#ff2e88]/15 text-white"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`gamathon-vs-live-pulse h-2 w-2 rounded-full ${
                    winnerName
                      ? "bg-[#fdb913]"
                      : phase === "live"
                        ? "bg-[#10b981]"
                        : "bg-[#ff2e88]"
                  }`}
                />
                {winnerName ? "Final" : phase === "live" ? "Match live" : "Live"}
              </span>
            </div>
          </header>

          {/* FULL-BLEED DIAGONAL SPLIT BROADCAST ARENA */}
          <div className="relative flex-1 overflow-hidden bg-[#120b3b]">
            {/* React Bits WebGL Volumetric Stadium LightRays */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[12] mix-blend-screen"
            >
              <LightRays
                raysOrigin="top-center"
                raysColor="#ffc2a9"
                raysSpeed={0.9}
                lightSpread={1.15}
                rayLength={1.7}
                followMouse={false}
                clickPulse={false}
                opacity={0.38}
                maxDevicePixelRatio={0.5}
              />
            </div>

            {/* React Bits WebGL Procedural Lightning Focused Along the Diagonal Clash Seam */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 z-[21] hidden w-[46vw] max-w-[680px] -translate-x-1/2 mix-blend-screen md:block"
              style={{
                maskImage:
                  "linear-gradient(90deg, transparent 0%, black 22%, black 78%, transparent 100%)",
                WebkitMaskImage:
                  "linear-gradient(90deg, transparent 0%, black 22%, black 78%, transparent 100%)",
              }}
            >
              <Lightning
                color="#ff2e88"
                bolts={2}
                branches={2}
                spread={0.14}
                angle={-10}
                thickness={0.75}
                glow={0.95}
                intensity={1.15}
                speed={1.3}
                mouseInteraction={false}
                clickStrike={false}
                opacity={0.62}
                dpr={0.6}
              />
            </div>

            {/* Subtle Broadcast Scanlines & Perspective Grid */}
            <div
              aria-hidden="true"
              className="gamathon-vs-scanlines pointer-events-none absolute inset-0 z-10"
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 1440 900"
              preserveAspectRatio="none"
              className="gamathon-vs-grid-idle pointer-events-none absolute inset-0 z-10 h-full w-full opacity-20 mix-blend-screen"
            >
              {PERSPECTIVE_GRID_LINES.map(([x1, y1, x2, y2], i) => (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="rgba(255,255,255,0.45)"
                  strokeWidth="1.25"
                />
              ))}
            </svg>

            {/* ================= PLAYER 1 TERRITORY ================= */}
            <section
              data-vs-p1-pane=""
              aria-label={`Player 1: ${p1Name}`}
              className="gamathon-vs-pane-p1 absolute inset-0 z-[5] overflow-hidden will-change-transform"
              style={{ background: "linear-gradient(135deg, #8a1670 0%, #3a1468 46%, #110a38 100%)" }}
            >
              <div data-vs-p1-backdrop="" className="pointer-events-none absolute inset-0 will-change-transform">
                <Image
                  src={game.image}
                  alt=""
                  fill
                  priority
                  sizes="100vw"
                  className="object-cover opacity-[0.16] saturate-150 mix-blend-screen"
                />
                <WordWall text={game.name} />
                <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-b from-transparent to-[#09051e]" />
              </div>

              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 z-10 w-2 sm:w-3"
                style={{ background: SIDE.p1.main }}
              />

              <div className="absolute top-0 left-0 z-20 flex h-1/2 w-full flex-col items-center justify-center gap-[1.6vh] px-4 md:left-0 md:top-0 md:h-full md:w-[46%] md:pb-[2vh]">
                <div data-vs-p1-plate="" className="will-change-transform">
                  <PlayerCard
                    side="p1"
                    name={p1Name}
                    photoUrl={match.p1.photoUrl}
                    seed={match.p1.seed}
                    gameName={game.name}
                    gameImage={game.image}
                    className="h-[22vh] md:h-[46vh] md:max-h-[38vw]"
                  />
                </div>
                <h2 data-vs-p1-item="" aria-label={p1Name} className="max-w-full">
                  <NameLockup side="p1" name={p1Name} />
                </h2>
                <div data-vs-p1-item="" className="flex items-center gap-[1.5vw]">
                  <Chevrons color={SIDE.p1.main}  />
                  <SeriesPips score={match.score1} winsNeeded={winsNeeded} side="p1" />
                  {showSeries && (
                    <div className="font-mono">
                      <Counter
                        value={match.score1}
                        fontSize="clamp(2rem, 6vh, 4.5rem)"
                        fontWeight={800}
                        textColor={SIDE.p1.soft}
                        duration={0.5}
                        bounce={0}
                        motionBlur={false}
                        intro={false}
                      />
                    </div>
                  )}
                  <Chevrons color={SIDE.p1.main}  />
                </div>
              </div>
            </section>

            {/* ================= PLAYER 2 TERRITORY ================= */}
            <section
              data-vs-p2-pane=""
              aria-label={`Player 2: ${p2Name}`}
              className="gamathon-vs-pane-p2 absolute inset-0 z-[5] overflow-hidden will-change-transform"
              style={{ background: "linear-gradient(225deg, #1747b8 0%, #171a6e 48%, #0c0830 100%)" }}
            >
              <div data-vs-p2-backdrop="" className="pointer-events-none absolute inset-0 will-change-transform">
                <Image
                  src={game.image}
                  alt=""
                  fill
                  priority
                  sizes="100vw"
                  className="object-cover opacity-[0.16] saturate-150 mix-blend-screen"
                />
                <WordWall text={game.name} />
                <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-b from-transparent to-[#09051e]" />
              </div>

              <div
                aria-hidden="true"
                className="absolute inset-y-0 right-0 z-10 w-2 sm:w-3"
                style={{ background: SIDE.p2.main }}
              />

              <div className="absolute bottom-0 right-0 z-20 flex h-1/2 w-full flex-col items-center justify-center gap-[1.6vh] px-4 md:right-0 md:top-0 md:h-full md:w-[46%] md:pb-[2vh]">
                <div data-vs-p2-plate="" className="will-change-transform">
                  <PlayerCard
                    side="p2"
                    name={p2Name}
                    photoUrl={match.p2.photoUrl}
                    seed={match.p2.seed}
                    gameName={game.name}
                    gameImage={game.image}
                    className="h-[22vh] md:h-[46vh] md:max-h-[38vw]"
                  />
                </div>
                <h2 data-vs-p2-item="" aria-label={p2Name} className="max-w-full">
                  <NameLockup side="p2" name={p2Name} />
                </h2>
                <div data-vs-p2-item="" className="flex items-center gap-[1.5vw]">
                  <Chevrons color={SIDE.p2.main} reverse />
                  <SeriesPips score={match.score2} winsNeeded={winsNeeded} side="p2" />
                  {showSeries && (
                    <div className="font-mono">
                      <Counter
                        value={match.score2}
                        fontSize="clamp(2rem, 6vh, 4.5rem)"
                        fontWeight={800}
                        textColor={SIDE.p2.soft}
                        duration={0.5}
                        bounce={0}
                        motionBlur={false}
                        intro={false}
                      />
                    </div>
                  )}
                  <Chevrons color={SIDE.p2.main} reverse />
                </div>
              </div>
            </section>

            {/* ================= EXACT GEOMETRIC DIAGONAL CLASH SEAM ================= */}
            <svg
              data-vs-rift=""
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full md:block will-change-transform"
            >
              <defs>
                <linearGradient
                  id="gamathon-rift-grad"
                  x1="56%"
                  y1="0%"
                  x2="44%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#ffc2a9" />
                  <stop offset="38%" stopColor="#ff2e88" />
                  <stop offset="50%" stopColor="#ffffff" />
                  <stop offset="65%" stopColor="#7938b9" />
                  <stop offset="100%" stopColor="#7dd3fc" />
                </linearGradient>
              </defs>
              <line
                x1="56"
                y1="0"
                x2="44"
                y2="100"
                stroke="#0a0624"
                strokeWidth="2.2"
                vectorEffect="non-scaling-stroke"
              />
              <line
                x1="56"
                y1="0"
                x2="44"
                y2="100"
                stroke="url(#gamathon-rift-grad)"
                strokeWidth="3.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            <svg
              data-vs-rift=""
              aria-hidden="true"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-20 block h-full w-full md:hidden will-change-transform"
            >
              <line
                x1="0"
                y1="53"
                x2="100"
                y2="47"
                stroke="#ff2e88"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            {/* ================= CENTER HERO — VS MARK ================= */}
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <div className="relative flex items-center justify-center">
                <div
                  data-vs-shard-left=""
                  aria-hidden="true"
                  className="absolute -bottom-[11vh] left-0 hidden w-16 sm:block md:w-20 lg:w-24 will-change-transform"
                >
                  <Image
                    src="/gamathon/shard-left.png"
                    alt=""
                    width={90}
                    height={81}
                    className="h-auto w-full drop-shadow-[0_12px_20px_rgba(10,6,36,0.78)]"
                  />
                </div>

                <div
                  data-vs-shard-right=""
                  aria-hidden="true"
                  className="absolute -bottom-[11vh] right-0 hidden w-16 sm:block md:w-20 lg:w-24 will-change-transform"
                >
                  <Image
                    src="/gamathon/shard-right.png"
                    alt=""
                    width={90}
                    height={66}
                    className="h-auto w-full drop-shadow-[0_12px_20px_rgba(10,6,36,0.78)]"
                  />
                </div>

                {/* React Bits ElectricBorder around the angled VS shield */}
                <div
                  data-vs-shield=""
                  aria-hidden="true"
                  className="absolute -skew-x-10 will-change-transform"
                >
                  <ElectricBorder
                    color="#ff2e88"
                    glowColor="#ffc2a9"
                    speed={1.35}
                    chaos={0.22}
                    strands={2}
                    arcs={3}
                    thickness={2}
                    glow={1.1}
                    borderRadius={16}
                    interactive={false}
                    className="h-24 w-40 bg-[#0c0728]/92 shadow-[0_26px_60px_rgba(6,3,24,0.92)] sm:h-34 sm:w-56 lg:h-[14vw] lg:w-[18vw]"
                  />
                </div>

                <span
                  data-vs-text=""
                  aria-label="versus"
                  className="relative z-10 block will-change-transform"
                >
                  <span className="gamathon-climate gamathon-vs-mark block px-4 py-1 text-[clamp(3.75rem,11vw,13rem)] uppercase leading-none tracking-[-0.04em]">
                    VS
                  </span>
                </span>

                <div
                  data-vs-sticker=""
                  aria-hidden="true"
                  className="absolute -right-12 -top-10 z-20 hidden h-24 w-24 items-center justify-center sm:flex md:-right-16 md:-top-12 md:h-28 md:w-28 lg:-right-20 lg:-top-14 lg:h-32 lg:w-32 will-change-transform"
                >
                  <Image
                    src="/gamathon/sticker-burst.png"
                    alt=""
                    fill
                    sizes="128px"
                    className="object-contain drop-shadow-[0_14px_24px_rgba(10,5,38,0.65)]"
                  />
                  <span className="gamathon-script relative -rotate-6 text-center text-sm leading-[1.08] text-[#24196b] md:text-base lg:text-lg">
                    Gamathon
                    <br />
                    4.0
                  </span>
                </div>
              </div>
            </div>

            {/* ================= WINNER OVERLAY ================= */}
            {isWinnerOverlay && winnerName && match.winner && (
              <div
                role="status"
                aria-live="assertive"
                className="absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#0b0726] px-4"
              >
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-80">
                  <PrismaticBurst
                    colors={
                      match.winner === "p2"
                        ? ["#38bdf8", "#7938b9", "#ffffff"]
                        : ["#ff2e88", "#7938b9", "#ffc2a9"]
                    }
                    intensity={1.8}
                    speed={0.6}
                    rayCount={24}
                    mouseInteraction={false}
                    clickBurst={false}
                    resolution={0.4}
                    dpr={1}
                  />
                </div>

                <div className="pointer-events-none absolute inset-x-0 top-0 -skew-y-1 bg-[#ff2e88] py-1">
                  <Ticker items={headline} speed={140} className="gm-condensed text-[4.5vh] text-white" />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 skew-y-1 bg-[#2563eb] py-1">
                  <Ticker items={headline} speed={140} direction="right" className="gm-condensed text-[4.5vh] text-white" />
                </div>

                <div className="relative flex w-full items-center justify-center gap-[4vw] px-[3vw]">
                  <PlayerCard
                    side={match.winner}
                    name={winnerName}
                    photoUrl={match[match.winner].photoUrl}
                    seed={match[match.winner].seed}
                    gameName={game.name}
                    gameImage={game.image}
                    className="hidden h-[56vh] shrink-0 md:block"
                  />
                  <div className="flex min-w-0 flex-col items-center gap-[2.5vh] text-center">
                    <span className="gm-condensed inline-flex -skew-x-6 items-center gap-4 bg-[#fdb913] px-8 py-2 text-[5vh] text-[#1a1200]">
                      <Trophy className="h-[4vh] w-[4vh]" aria-hidden="true" />
                      {isGrandFinalWinner ? "Tournament champion" : "Match winner"}
                    </span>
                    <div
                      className="flex max-w-full min-w-0 justify-center"
                      style={
                        {
                          "--gm-winner-size": `min(13vh, ${(54 / (Math.max(6, winnerName.length) * 0.95)).toFixed(2)}vw)`,
                        } as CSSProperties
                      }
                    >
                      <BlurText
                        key={`winner-${match.id}-${winnerName}`}
                        text={winnerName.toUpperCase()}
                        animateBy="letters"
                        effect="focus"
                        trigger="load"
                        staggerFrom="center"
                        delay={38}
                        stepDuration={0.35}
                        color="#ffffff"
                        className="gm-gamathon justify-center text-[length:var(--gm-winner-size)] leading-[1.05] drop-shadow-[0_10px_0_rgba(18,11,59,0.92)]"
                      />
                    </div>
                    <ShinyText
                      text={`${game.name}${match.round ? ` · ${match.round}` : ""}`}
                      color="#ffc2a9"
                      shineColor="#ffffff"
                      speed={2.4}
                      className="gm-condensed text-[5vh]"
                    />
                    {showSeries && (
                      <p className="gm-condensed tabular-data text-[4.5vh] text-white/85">
                        {p1Name} {match.score1} – {match.score2} {p2Name}
                      </p>
                    )}
                  </div>
                </div>

                <Confetti side={match.winner} />
              </div>
            )}
          </div>

          {/* BOTTOM STADIUM TICKER RIBBON */}
          <footer
            data-vs-ribbon=""
            className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-t border-white/70 bg-[#edebf4] px-5 text-[#24196b] sm:h-20 sm:px-8 lg:px-12 will-change-transform"
          >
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

            <div className="hidden min-w-0 flex-1 items-center self-stretch overflow-hidden bg-[#24196b] md:flex">
              <Ticker
                items={[
                  upNextLabel ? `Up next: ${upNextLabel}` : `${p1Name} vs ${p2Name}`,
                  `${game.name}${match.round ? ` · ${match.round}` : ""}`,
                  venueText,
                  "#Gamathon4 #ACMUETNC",
                ]}
                className="gm-condensed text-3xl text-white"
              />
            </div>

            <div className="text-right leading-tight">
              <p className="text-xs font-extrabold tracking-tight text-[#24196b] sm:text-sm lg:text-base">
                gamathon.acmuetnc.tech
              </p>
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#d81b6a]">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    winnerName
                      ? "bg-[#d97706]"
                      : phase === "live"
                        ? "bg-[#059669]"
                        : "bg-[#ff2e88]"
                  }`}
                />
                {winnerName
                  ? "Final result"
                  : phase === "live"
                    ? "Match live"
                    : phase === "countdown"
                      ? "Starting"
                      : "Pre-match arena"}
              </p>
            </div>
          </footer>
        </div>
      </div>
  );
}
