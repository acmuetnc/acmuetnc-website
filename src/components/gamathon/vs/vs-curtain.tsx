"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import gsap from "gsap";

/**
 * The one broadcast curtain every /vs transition goes through: walkout scenes,
 * countdown -> live, stage <-> bracket, winner reveal, rematch, skip.
 *
 * A diagonal slab sweeps left to right, trimmed with a pink and a sky stripe
 * and the same gradient edge as the VS seam. The screen is fully covered for a
 * beat while the content underneath swaps, then the slab's trailing edge
 * sweeps through and uncovers the new scene. Because it is a single element
 * with a single timing, every transition looks and feels the same.
 */

/** Every edge leans like the VS seam: its top sits LEAN% right of its bottom. */
const LEAN = 6;
const PINK_W = 4.5;
const BLUE_W = 2.8;
const TRIM_W = PINK_W + BLUE_W;
const EDGE_W = 0.8;

/** `a` is the slab's trailing edge, `b` its leading edge (percent of width). */
const A_START = -LEAN;
const A_END = 100 + LEAN + TRIM_W + EDGE_W + 1;
const B_START = -LEAN - TRIM_W - EDGE_W - 1;
const B_END = 100 + LEAN;

/** Seconds from the sweep starting to the screen being fully covered. */
export const CURTAIN_COVER = 0.34;
const HOLD = 0.05;
const UNCOVER = 0.34;
/** Seconds from the screen being fully covered to it being fully clear. */
export const CURTAIN_CLEAR = HOLD + UNCOVER;
const EASE = "power3.inOut";

const PINK = "#ff2e88";
const BLUE = "#38bdf8";
const NAVY = "#0a0624";

export interface VsCurtainApi {
  /**
   * Plays one sweep. `onCover` runs while the screen is fully covered, which is
   * the moment to swap whatever is underneath.
   *
   * A normal sweep replaces any sweep already running (the replaced sweep's
   * `onCover` still runs, so no state change is ever lost). A `soft` sweep is
   * decorative, such as one scheduled inside a walkout timeline, and is skipped
   * when the curtain is already busy.
   */
  sweep: (onCover?: () => void, opts?: { soft?: boolean }) => void;
  /** Stops any sweep and hides the curtain. */
  reset: () => void;
}

const band = (a: number, b: number) =>
  `${a + LEAN},0 ${b + LEAN},0 ${b - LEAN},100 ${a - LEAN},100`;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

interface CurtainController extends VsCurtainApi {
  /** Callback ref for the curtain's <svg>. */
  attach: (svg: SVGSVGElement | null) => void;
}

function createCurtain(): CurtainController {
  let svgEl: SVGSVGElement | null = null;
  const getSvg = () => svgEl;
  const pos = { a: A_START, b: B_START };
  let timeline: gsap.core.Timeline | null = null;
  let pendingCover: (() => void) | null = null;
  let cache: { svg: SVGSVGElement; nodes: Record<string, Element | null> } | null =
    null;

  const nodes = () => {
    const svg = getSvg();
    if (!svg) return null;
    if (cache?.svg !== svg) {
      const pick = (key: string) => svg.querySelector(`[data-k="${key}"]`);
      cache = {
        svg,
        nodes: Object.fromEntries(
          ["body", "fp", "fb", "fe", "rp", "rb", "re"].map((k) => [k, pick(k)])
        ),
      };
    }
    return cache.nodes;
  };

  const paint = () => {
    const found = nodes();
    if (!found) return;
    const { a, b } = pos;
    const front = b + TRIM_W;
    const rear = a - TRIM_W;
    const points: Record<string, string> = {
      body: band(a, Math.max(a, b)),
      fp: band(b, b + PINK_W),
      fb: band(b + PINK_W, front),
      fe: band(front, front + EDGE_W),
      rp: band(a - PINK_W, a),
      rb: band(rear, a - PINK_W),
      re: band(rear - EDGE_W, rear),
    };
    for (const key of Object.keys(points)) {
      found[key]?.setAttribute("points", points[key]);
    }
  };

  const show = (on: boolean) => {
    const svg = getSvg();
    if (svg) svg.style.visibility = on ? "visible" : "hidden";
  };

  const flush = () => {
    const fn = pendingCover;
    pendingCover = null;
    fn?.();
  };

  const stop = () => {
    timeline?.kill();
    timeline = null;
  };

  return {
    attach(svg) {
      svgEl = svg;
    },

    sweep(onCover, opts) {
      if (prefersReducedMotion()) {
        onCover?.();
        return;
      }
      if (timeline && opts?.soft) return;

      if (timeline) {
        stop();
        flush();
      }

      pendingCover = onCover ?? null;
      pos.a = A_START;
      pos.b = B_START;
      paint();
      show(true);

      const tl = gsap.timeline({
        onComplete: () => {
          show(false);
          if (timeline === tl) timeline = null;
        },
      });
      tl.to(pos, { b: B_END, duration: CURTAIN_COVER, ease: EASE, onUpdate: paint })
        .call(flush, undefined, CURTAIN_COVER)
        .to(
          pos,
          { a: A_END, duration: UNCOVER, ease: EASE, onUpdate: paint },
          CURTAIN_COVER + HOLD
        );
      timeline = tl;
    },

    reset() {
      stop();
      pendingCover = null;
      pos.a = A_START;
      pos.b = B_START;
      paint();
      show(false);
    },
  };
}

const NOOP: VsCurtainApi = {
  sweep: (onCover) => onCover?.(),
  reset: () => {},
};

const CurtainContext = createContext<VsCurtainApi>(NOOP);

export function useVsCurtain(): VsCurtainApi {
  return useContext(CurtainContext);
}

export function VsCurtainProvider({ children }: { children: ReactNode }) {
  const gradId = `gm-curtain-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [curtain] = useState(createCurtain);
  const attachSvg = useCallback(
    (node: SVGSVGElement | null) => curtain.attach(node),
    [curtain]
  );

  useEffect(() => () => curtain.reset(), [curtain]);

  return (
    <CurtainContext.Provider value={curtain}>
      {children}
      <svg
        ref={attachSvg}
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none invisible fixed inset-0 z-[80] h-full w-full"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffc2a9" />
            <stop offset="38%" stopColor={PINK} />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#7938b9" />
            <stop offset="100%" stopColor="#7dd3fc" />
          </linearGradient>
        </defs>
        <polygon data-k="body" fill={NAVY} />
        <polygon data-k="fp" fill={PINK} />
        <polygon data-k="fb" fill={BLUE} />
        <polygon data-k="fe" fill={`url(#${gradId})`} />
        <polygon data-k="rp" fill={PINK} />
        <polygon data-k="rb" fill={BLUE} />
        <polygon data-k="re" fill={`url(#${gradId})`} />
      </svg>
    </CurtainContext.Provider>
  );
}
