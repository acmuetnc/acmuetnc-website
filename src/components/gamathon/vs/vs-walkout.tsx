"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import LightTunnel from "@/components/reactbits/LightTunnel";
import { Chevrons, SIDE, type Side } from "./vs-fx";
import { NameLockup, PlayerCard } from "./vs-player-card";
import type { TournamentMatch, VsGameOption } from "./types";

const TITLE_END = 1.8;
const SCENE = 2.4;

/** The last player scene is still on screen when the wipe to the VS stage begins. */
const HANDOFF_AT = TITLE_END + SCENE * 2 - 0.3;
const WIPE_SECONDS = 0.8;

/**
 * The wipe edge leans the same way as the VS seam (top sits further right than
 * the bottom), expressed in percent of the viewport width.
 */
const EDGE_LEAN = 6;

export function VsWalkout({
  match,
  game,
  p1Name,
  p2Name,
  onHandoff,
}: {
  match: TournamentMatch;
  game: VsGameOption;
  p1Name: string;
  p2Name: string;
  /** Fired the moment the wipe starts, so the VS stage can build in underneath. */
  onHandoff: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const edgeRef = useRef<SVGSVGElement | null>(null);
  const handoffRef = useRef(onHandoff);
  const [done, setDone] = useState(false);

  useEffect(() => {
    handoffRef.current = onHandoff;
  }, [onHandoff]);

  useEffect(() => {
    const root = rootRef.current;
    const edge = edgeRef.current;
    if (!root || !edge) return;

    const edgeLines = Array.from(edge.querySelectorAll("line"));
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const tl = gsap.timeline({ onComplete: () => setDone(true) });

      gsap.set(q("[data-wo-scene]"), { autoAlpha: 0 });
      gsap.set(edge, { autoAlpha: 0 });

      // Scene 0: game title
      tl.set(q('[data-wo-scene="title"]'), { autoAlpha: 1 }, 0)
        .fromTo(
          q("[data-wo-art]"),
          { scale: 1.3 },
          { scale: 1.05, duration: TITLE_END, ease: "power2.out" },
          0
        )
        .fromTo(
          q("[data-wo-title]"),
          { scale: 1.2, autoAlpha: 0 },
          { scale: 1, autoAlpha: 1, duration: 0.6, ease: "power3.out" },
          0.1
        )
        .fromTo(
          q("[data-wo-chip]"),
          { yPercent: 60, autoAlpha: 0 },
          { yPercent: 0, autoAlpha: 1, duration: 0.45, stagger: 0.08, ease: "power3.out" },
          0.4
        )
        .to(
          q('[data-wo-scene="title"]'),
          { autoAlpha: 0, duration: 0.2, ease: "power1.in" },
          TITLE_END - 0.2
        );

      // Scenes 1 & 2: each player walks out
      (["p1", "p2"] as const).forEach((side, i) => {
        const at = TITLE_END + i * SCENE;
        const isLast = i === 1;
        const dir = side === "p1" ? -1 : 1;
        const el = (name: string) => q(`[data-wo-${side}="${name}"]`);

        tl.set(q(`[data-wo-scene="${side}"]`), { autoAlpha: 1 }, at)
          .fromTo(
            el("slab"),
            { xPercent: 120 * dir },
            { xPercent: 0, duration: 0.55, stagger: 0.07, ease: "power4.out" },
            at
          )
          .fromTo(
            el("card"),
            { xPercent: 60 * dir, autoAlpha: 0 },
            { xPercent: 0, autoAlpha: 1, duration: 0.7, ease: "power4.out" },
            at + 0.08
          )
          .fromTo(
            el("name"),
            { x: -160 * dir, autoAlpha: 0 },
            { x: 0, autoAlpha: 1, duration: 0.55, stagger: 0.12, ease: "power4.out" },
            at + 0.22
          )
          // slow push-in so the hold never looks frozen
          .fromTo(
            el("stage"),
            { scale: 1 },
            { scale: 1.05, duration: SCENE, ease: "none" },
            at
          );

        // The last scene is wiped away by the handoff instead of fading.
        if (!isLast) {
          tl.to(
            q(`[data-wo-scene="${side}"]`),
            { autoAlpha: 0, duration: 0.2, ease: "power1.in" },
            at + SCENE - 0.2
          );
        }
      });

      // Handoff: a diagonal wipe, leaning like the VS seam, uncovers the VS
      // stage. The stage starts building the instant the wipe starts, so the
      // two overlap instead of cutting from one to the other.
      tl.call(() => handoffRef.current(), undefined, HANDOFF_AT);

      if (reduceMotion) {
        tl.to(
          root,
          { autoAlpha: 0, duration: 0.3, ease: "power1.out" },
          HANDOFF_AT
        );
      } else {
        const wipe = { e: -EDGE_LEAN };
        const paint = () => {
          const top = wipe.e + EDGE_LEAN;
          const bottom = wipe.e - EDGE_LEAN;
          root.style.clipPath = `polygon(${top}% 0, 100% 0, 100% 100%, ${bottom}% 100%)`;
          edgeLines.forEach((line) => {
            line.setAttribute("x1", String(top));
            line.setAttribute("x2", String(bottom));
          });
        };

        tl.set(edge, { autoAlpha: 1 }, HANDOFF_AT)
          .to(
            wipe,
            {
              e: 100 + EDGE_LEAN,
              duration: WIPE_SECONDS,
              ease: "power2.inOut",
              onUpdate: paint,
            },
            HANDOFF_AT
          )
          .set(edge, { autoAlpha: 0 }, HANDOFF_AT + WIPE_SECONDS);
      }
    }, root);

    return () => ctx.revert();
  }, []);

  if (done) return null;

  const scene = (side: Side, name: string) => {
    const c = SIDE[side];
    const player = match[side];
    const right = side === "p2";
    const mark = (part: string) => ({ [`data-wo-${side}`]: part });
    return (
      <div data-wo-scene={side} className="invisible absolute inset-0 overflow-hidden">
        {[
          ["w-[62%]", c.deep, 0.92],
          ["w-[44%]", c.main, 0.55],
          ["w-[12%]", c.soft, 0.9],
        ].map(([width, color, opacity]) => (
          <div
            key={String(width)}
            {...mark("slab")}
            className={`absolute -inset-y-10 -skew-x-12 ${width} ${right ? "-right-24" : "-left-24"}`}
            style={{ background: String(color), opacity: Number(opacity) }}
          />
        ))}
        <div
          {...mark("stage")}
          className={`relative flex h-full items-center justify-center gap-[4vw] px-[5vw] ${right ? "flex-row-reverse" : ""}`}
        >
          <div {...mark("card")} className="shrink-0">
            <PlayerCard
              side={side}
              name={name}
              photoUrl={player.photoUrl}
              seed={player.seed}
              gameName={game.name}
              gameImage={game.image}
              className="h-[70vh] max-h-[58vw]"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-[3vh]">
            <div {...mark("name")} className="flex items-center gap-4">
              <Chevrons color={c.main} />
              <span className="gm-condensed text-[5vh] tracking-[0.12em] text-white">
                {c.label}
              </span>
              <Chevrons color={c.main} reverse />
            </div>
            <div {...mark("name")} className="max-w-full">
              <NameLockup side={side} name={name} maxVw={15} maxVh={30} widthVw={50} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div
        ref={rootRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[55] overflow-hidden bg-[#0a0624]"
      >
        <div className="absolute inset-0 opacity-70">
          <LightTunnel
            cableColor="#7938b9"
            pulseColor="#ff2e88"
            speed={0.45}
            pulseSpeed={3}
            mouseInteraction={false}
            clickSurge={false}
            intro={false}
            dpr={1}
          />
        </div>

        <div data-wo-scene="title" className="invisible absolute inset-0">
          <div data-wo-art="" className="absolute inset-0">
            <Image src={game.image} alt="" fill sizes="100vw" className="object-cover opacity-30 blur-md mix-blend-screen" />
          </div>
          <div className="relative flex h-full flex-col items-center justify-center gap-[3vh] px-[4vw] text-center">
            <span data-wo-chip="" className="gm-condensed text-[5vh] tracking-[0.2em] text-[#ffc2a9]">
              Gamathon 4.0 presents
            </span>
            <span
              data-wo-title=""
              className="gm-condensed text-white leading-[0.86] [text-shadow:0.05em_0.05em_0_#ff2e88]"
              style={{ fontSize: `min(26vh, ${(150 / Math.max(5, game.name.length)).toFixed(2)}vw)` }}
            >
              {game.name}
            </span>
            {match.round && (
              <span data-wo-chip="" className="gm-condensed -skew-x-6 bg-[#ff2e88] px-10 py-2 text-[7vh] text-white">
                {match.round}
              </span>
            )}
          </div>
        </div>

        {scene("p1", p1Name)}
        {scene("p2", p2Name)}
      </div>

      {/* Leading edge of the wipe; same gradient as the VS seam it hands off to. */}
      <svg
        ref={edgeRef}
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none invisible fixed inset-0 z-[56] h-full w-full"
      >
        <defs>
          <linearGradient id="gamathon-wipe-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffc2a9" />
            <stop offset="38%" stopColor="#ff2e88" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#7938b9" />
            <stop offset="100%" stopColor="#7dd3fc" />
          </linearGradient>
        </defs>
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="100"
          stroke="#0a0624"
          strokeWidth="2.2"
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="100"
          stroke="url(#gamathon-wipe-grad)"
          strokeWidth="3.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </>
  );
}
