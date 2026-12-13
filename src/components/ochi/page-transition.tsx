"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { isGamathonHost } from "@/lib/domains";

type TransitionPhase = "idle" | "cover" | "reveal";

interface TransitionState {
  phase: TransitionPhase;
  label: string;
  id: number;
}

const ROUTE_LABELS: Record<string, string> = {
  "/": "ACM UET NC",
  "/events": "Events",
  "/gamathon": "Gamathon 4.0",
  "/gamathon/status": "Pass Status",
  "/gamathon/vs": "Match Face-Off",
  "/status": "Pass Status",
  "/admin": "Admin",
  "/hierarchy": "Hierarchy",
  "/gallery": "Gallery",
  "/logo": "Brand Kit",
  "/join": "Join Us",
  "/contact": "Contact Us",
};

const SLUG_ACRONYMS = new Set(["pubg", "fifa", "blur", "cs", "cs2", "fc"]);

function formatSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) =>
      SLUG_ACRONYMS.has(word.toLowerCase())
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(" ");
}

const isAdminPath = (pathname: string) =>
  pathname === "/admin" || pathname.startsWith("/admin/");

const isStagePath = (pathname: string) =>
  pathname === "/gamathon/vs" ||
  pathname.startsWith("/gamathon/vs/") ||
  pathname === "/vs";

function getRouteLabel(pathname: string): string {
  const onGamathonSubdomain =
    typeof window !== "undefined" && isGamathonHost(window.location.host);

  if (onGamathonSubdomain) {
    if (pathname === "/" || pathname === "/gamathon") {
      return "Gamathon 4.0";
    }
    if (pathname === "/status" || pathname === "/gamathon/status") {
      return "Pass Status";
    }
    const slug = pathname.replace(/^\/gamathon\//, "/").slice(1).split("/")[0];
    return formatSlug(slug);
  }

  if (isAdminPath(pathname)) return "Admin";

  if (ROUTE_LABELS[pathname]) return ROUTE_LABELS[pathname];

  if (pathname.startsWith("/gamathon/")) {
    const slug = pathname.slice("/gamathon/".length).split("/")[0];
    return formatSlug(slug);
  }

  if (pathname.startsWith("/events/")) {
    const slug = pathname.slice("/events/".length).split("/")[0];
    return formatSlug(slug);
  }

  const segment = pathname.split("/").filter(Boolean).pop();
  return segment ? formatSlug(segment) : "ACM UET NC";
}

const OCHI_CURVE_EASE = [0.76, 0, 0.24, 1] as const;

export function OchiPageTransition() {
  const pathname = usePathname();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [dimensions, setDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const [transition, setTransition] = useState<TransitionState>(() => ({
    phase: isStagePath(pathname) ? "idle" : "reveal",
    label: getRouteLabel(pathname),
    id: 0,
  }));

  const prevPathnameRef = useRef(pathname);
  const phaseRef = useRef<TransitionPhase>(transition.phase);
  const pendingHrefRef = useRef<string | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    phaseRef.current = transition.phase;
  }, [transition.phase]);

  // Measure viewport dimensions (mirrors ochi-website-clone Curve.jsx)
  useEffect(() => {
    const measure = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, []);

  // Intercept internal cross-page link clicks to play the curved cover sweep first
  useEffect(() => {
    if (prefersReducedMotion) return;

    const handleClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:")
      ) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname) return;
      // Switching sections inside /admin/* should happen immediately without the page curtain
      if (isAdminPath(window.location.pathname) && isAdminPath(url.pathname)) {
        return;
      }

      e.preventDefault();
      if (phaseRef.current === "cover") return;

      pendingHrefRef.current = `${url.pathname}${url.search}${url.hash}`;
      setTransition((prev) => ({
        phase: "cover",
        label: getRouteLabel(url.pathname),
        id: prev.id + 1,
      }));
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
    };
  }, [prefersReducedMotion]);

  // Reveal the new page once pathname updates (works for link clicks + browser back/forward)
  useEffect(() => {
    const prevPath = prevPathnameRef.current;
    if (prevPath === pathname) return;
    prevPathnameRef.current = pathname;
    pendingHrefRef.current = null;

    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }

    if (prefersReducedMotion) return;
    if (isAdminPath(prevPath) && isAdminPath(pathname)) return;
    if (isStagePath(pathname)) return;

    const raf = requestAnimationFrame(() => {
      setTransition((prev) => ({
        phase: "reveal",
        label: getRouteLabel(pathname),
        id: prev.id + 1,
      }));
    });

    return () => cancelAnimationFrame(raf);
  }, [pathname, prefersReducedMotion]);

  // Cleanup any safety timer on unmount
  useEffect(() => {
    return () => {
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    };
  }, []);

  if (prefersReducedMotion || transition.phase === "idle") {
    return null;
  }

  const width = dimensions?.width ?? 0;
  const height = dimensions?.height ?? 0;
  const curveDepth = Math.min(300, Math.round(height * 0.32));

  // Matches ochi-website-clone Curve.jsx quadratic bezier curtain paths
  const curvedPath = `
    M0 ${curveDepth}
    Q${width / 2} 0 ${width} ${curveDepth}
    L${width} ${height + curveDepth}
    Q${width / 2} ${height + curveDepth * 2} 0 ${height + curveDepth}
    L0 ${curveDepth} Z
  `;

  const flatBottomPath = `
    M0 ${curveDepth}
    Q${width / 2} 0 ${width} ${curveDepth}
    L${width} ${height}
    Q${width / 2} ${height} 0 ${height}
    L0 ${curveDepth} Z
  `;

  const isCovering = transition.phase === "cover";

  const handleSvgComplete = () => {
    if (transition.phase === "cover") {
      const nextHref = pendingHrefRef.current;
      if (nextHref) {
        pendingHrefRef.current = null;
        router.push(nextHref);

        // Safety fallback so the curtain can never remain stuck if a route redirects back
        safetyTimerRef.current = setTimeout(() => {
          setTransition((prev) =>
            prev.phase === "cover"
              ? { ...prev, phase: "reveal", id: prev.id + 1 }
              : prev
          );
        }, 1200);
      }
    } else if (transition.phase === "reveal") {
      setTransition((prev) =>
        prev.phase === "reveal" ? { ...prev, phase: "idle" } : prev
      );
    }
  };

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[90] pointer-events-none overflow-hidden"
    >
      {/* Solid fallback before viewport measurements resolve on initial paint */}
      {dimensions === null && (
        <div className="fixed inset-0 z-[90] bg-[#F1F1F1]" />
      )}

      {/* Route Title (mirrors ochi-website-clone Curve.jsx text motion) */}
      <motion.p
        key={`label-${transition.id}`}
        initial={
          isCovering
            ? { opacity: 0, top: "47.5%" }
            : { opacity: 1, top: "40%" }
        }
        animate={
          isCovering
            ? {
              opacity: 1,
              top: "40%",
              transition: {
                duration: 0.45,
                delay: 0.2,
                ease: [0.33, 1, 0.68, 1],
              },
            }
            : {
              opacity: 0,
              top: -100,
              transition: {
                duration: 0.75,
                delay: 0.35,
                ease: OCHI_CURVE_EASE,
              },
            }
        }
        className="fixed left-1/2 -translate-x-1/2 z-[100] font-founders uppercase font-semibold tracking-[-0.02em] text-[#111111] text-[44px] sm:text-[58px] lg:text-[72px] leading-none text-center whitespace-nowrap select-none"
      >
        {transition.label}
      </motion.p>

      {/* Curved SVG Curtain (mirrors ochi-website-clone Curve.jsx SVG) */}
      {dimensions !== null && (
        <motion.svg
          key={`svg-${transition.id}`}
          width={width}
          height={height + curveDepth * 2}
          viewBox={`0 0 ${width} ${height + curveDepth * 2}`}
          initial={isCovering ? { top: height } : { top: -curveDepth }}
          animate={
            isCovering
              ? {
                top: -curveDepth,
                transition: {
                  duration: 0.65,
                  ease: OCHI_CURVE_EASE,
                },
              }
              : {
                top: -(height + curveDepth * 2),
                transition: {
                  duration: 0.75,
                  delay: 0.35,
                  ease: OCHI_CURVE_EASE,
                },
              }
          }
          onAnimationComplete={handleSvgComplete}
          className="fixed left-0 w-full z-[95] pointer-events-none"
          style={{ height: height + curveDepth * 2 }}
        >
          <motion.path
            fill="#F1F1F1"
            initial={{ d: curvedPath }}
            animate={
              isCovering
                ? {
                  d: curvedPath,
                  transition: {
                    duration: 0.65,
                    ease: OCHI_CURVE_EASE,
                  },
                }
                : {
                  d: flatBottomPath,
                  transition: {
                    duration: 0.75,
                    delay: 0.35,
                    ease: OCHI_CURVE_EASE,
                  },
                }
            }
          />
        </motion.svg>
      )}
    </div>
  );
}
