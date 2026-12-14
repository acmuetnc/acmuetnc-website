"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import LightTunnel from "@/components/reactbits/LightTunnel";
import { CURTAIN_CLEAR, CURTAIN_COVER, useVsCurtain } from "./vs-curtain";
import { Chevrons, SIDE, type Side } from "./vs-fx";
import { NameLockup, PlayerCard } from "./vs-player-card";
import type { TournamentMatch, VsGameOption } from "./types";

const TITLE_END = 1.8;
const SCENE = 2.4;

/**
 * Moments the curtain is fully closed. Each scene change happens exactly then,
 * so the swap is hidden and the new scene's entrance plays as the curtain opens.
 */
const SWAP_P1 = TITLE_END;
const SWAP_P2 = TITLE_END + SCENE;
const SWAP_STAGE = TITLE_END + SCENE * 2;

/** The countdown screen mounts a beat before the last swap so it is ready when the curtain opens. */
const HANDOFF_LEAD = 0.15;

export function VsWalkout({
  match,
  game,
  p1Name,
  p2Name,
  onHandoff,
  onComplete,
}: {
  match: TournamentMatch;
  game: VsGameOption;
  p1Name: string;
  p2Name: string;
  /** Fired just before the last curtain closes, so the countdown screen renders underneath. */
  onHandoff: () => void;
  /** Fired once the last curtain has cleared. */
  onComplete?: () => void;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const handoffRef = useRef(onHandoff);
  const completeRef = useRef(onComplete);
  const curtain = useVsCurtain();
  const [done, setDone] = useState(false);

  useEffect(() => {
    handoffRef.current = onHandoff;
  }, [onHandoff]);

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const tl = gsap.timeline({
        onComplete: () => {
          setDone(true);
          completeRef.current?.();
        },
      });

      gsap.set(q("[data-wo-scene]"), { autoAlpha: 0 });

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
        .set(q('[data-wo-scene="title"]'), { autoAlpha: 0 }, SWAP_P1);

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

        // The last scene is cleared by the handoff below instead.
        if (!isLast) {
          tl.set(q(`[data-wo-scene="${side}"]`), { autoAlpha: 0 }, at + SCENE);
        }
      });

      // One curtain sweep per scene change, closed exactly on each swap.
      [SWAP_P1, SWAP_P2, SWAP_STAGE].forEach((swapAt) => {
        tl.call(
          () => curtain.sweep(undefined, { soft: true }),
          undefined,
          swapAt - CURTAIN_COVER
        );
      });

      // Final swap: the walkout goes away and the countdown screen is underneath.
      // The tail keeps the timeline alive until the curtain has fully cleared.
      tl.call(() => handoffRef.current(), undefined, SWAP_STAGE - HANDOFF_LEAD)
        .set(root, { autoAlpha: 0 }, SWAP_STAGE)
        .to({}, { duration: CURTAIN_CLEAR }, SWAP_STAGE);
    }, root);

    return () => ctx.revert();
  }, [curtain]);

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
          {/* The game title is the biggest type in the walkout, so it takes the Gamathon face. */}
          <span
            data-wo-title=""
            className="gm-gamathon leading-[1.05] text-white [text-shadow:0.05em_0.05em_0_#ff2e88]"
            style={{ fontSize: `min(22vh, ${(92 / (Math.max(4, game.name.length) * 0.95)).toFixed(2)}vw)` }}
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
  );
}
