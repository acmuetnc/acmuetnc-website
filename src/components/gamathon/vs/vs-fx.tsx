"use client";

import { useEffect, useRef } from "react";
import LogoLoop from "@/components/reactbits/LogoLoop";

export const SIDE = {
  p1: { main: "#ff2e88", soft: "#ffc2a9", deep: "#5b0f5e", label: "Player 1" },
  p2: { main: "#38bdf8", soft: "#bae6fd", deep: "#10267a", label: "Player 2" },
} as const;

export type Side = keyof typeof SIDE;

/** Static broadcast chevrons. */
export function Chevrons({
  color,
  reverse = false,
  count = 5,
  className = "",
}: {
  color: string;
  reverse?: boolean;
  count?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex gap-1 ${reverse ? "flex-row-reverse" : ""} ${className}`}
    >
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={`gm-fx-chevron ${reverse ? "gm-fx-chevron-left" : ""}`}
          style={{ background: color }}
        />
      ))}
    </div>
  );
}

/** Endless React Bits LogoLoop strip of broadcast headlines. */
export function Ticker({
  items,
  speed = 90,
  direction = "left",
  className = "",
}: {
  items: string[];
  speed?: number;
  direction?: "left" | "right";
  className?: string;
}) {
  return (
    <LogoLoop
      logos={items.map((text) => ({
        ariaLabel: text,
        node: (
          <span className="flex items-center gap-7 whitespace-nowrap">
            {text}
            <span aria-hidden="true" className="opacity-60">
              ▸▸
            </span>
          </span>
        ),
      }))}
      speed={speed}
      direction={direction}
      gap={28}
      fadeOut={false}
      draggable={false}
      pauseOnHover={false}
      intro={false}
      ariaLabel="Match headlines"
      className={className}
    />
  );
}

/** Giant outlined word wall scrolling behind the players (CSS so both panes stay in sync). */
export function WordWall({ text }: { text: string }) {
  const run = Array.from({ length: 4 }, () => text).join(" • ");
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-[2vh] overflow-hidden"
    >
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className={`gm-fx-wall gm-condensed ${row === 1 ? "gm-fx-wall-reverse" : ""}`}
        >
          <span>{run} • </span>
          <span>{run} • </span>
        </div>
      ))}
    </div>
  );
}

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  flip: number;
  vflip: number;
  sway: number;
  swayPhase: number;
  color: string;
  round: boolean;
  delay: number;
}

const GOLD = "#fdb913";
const LIFE = 5.2;
const FADE = 1.4;

/**
 * One-shot confetti: two cannons fire from the bottom corners, the pieces
 * decelerate against air drag, then flutter down and fade. Runs for a few
 * seconds and stops; nothing animates once it has finished.
 */
export function Confetti({ side }: { side?: Side }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const palette = side
      ? [SIDE[side].main, SIDE[side].soft, "#ffffff", GOLD]
      : [SIDE.p1.main, SIDE.p1.soft, SIDE.p2.main, "#ffffff", GOLD];
    const pick = <T,>(list: readonly T[]) =>
      list[Math.floor(Math.random() * list.length)];

    const pieces: Piece[] = [];
    const fire = (fromLeft: boolean, count: number, extraDelay: number) => {
      for (let i = 0; i < count; i++) {
        // 50-85 degrees up from the horizontal, angled toward the centre.
        const angle = ((50 + Math.random() * 35) * Math.PI) / 180;
        const speed = h * (1.1 + Math.random() * 1.1);
        const dir = fromLeft ? 1 : -1;
        const size = 6 + Math.random() * 7;
        pieces.push({
          x: fromLeft ? w * 0.02 : w * 0.98,
          y: h * 1.02,
          vx: Math.cos(angle) * speed * dir,
          vy: -Math.sin(angle) * speed,
          w: size,
          h: size * (Math.random() < 0.3 ? 1 : 1.9),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          flip: Math.random() * Math.PI * 2,
          vflip: 6 + Math.random() * 8,
          sway: 10 + Math.random() * 24,
          swayPhase: Math.random() * Math.PI * 2,
          color: pick(palette),
          round: Math.random() < 0.18,
          delay: extraDelay + Math.random() * 0.22,
        });
      }
    };
    fire(true, 55, 0);
    fire(false, 55, 0);
    fire(true, 30, 0.45);
    fire(false, 30, 0.45);

    const gravity = () => h * 1.25;
    const drag = 3;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;
      ctx.clearRect(0, 0, w, h);

      let alive = 0;
      for (const p of pieces) {
        const t = elapsed - p.delay;
        if (t < 0) {
          alive++;
          continue;
        }
        if (t > LIFE || p.y > h + 40) continue;
        alive++;

        p.vx *= Math.exp(-drag * dt);
        p.vy = (p.vy + gravity() * dt) * Math.exp(-drag * dt);
        p.x += p.vx * dt + Math.sin(t * 5 + p.swayPhase) * p.sway * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.flip += p.vflip * dt;

        const fade = Math.min(1, (LIFE - t) / FADE);
        const shade = 0.6 + 0.4 * Math.abs(Math.cos(p.flip));
        ctx.globalAlpha = Math.max(0, fade) * shade;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.flip));
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (alive > 0) raf = requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [side]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
    />
  );
}
