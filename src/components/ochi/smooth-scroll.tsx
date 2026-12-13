"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import "locomotive-scroll/locomotive-scroll.css";

export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (
      pathname === "/gamathon/vs" ||
      pathname.startsWith("/gamathon/vs/") ||
      pathname === "/vs"
    ) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let cancelled = false;
    let instance: InstanceType<
      typeof import("locomotive-scroll").default
    > | null = null;

    (async () => {
      const LocomotiveScroll = (await import("locomotive-scroll")).default;
      if (cancelled) return;

      instance = new LocomotiveScroll({
        lenisOptions: {
          anchors: true,
        },
      });
    })();

    return () => {
      cancelled = true;
      instance?.destroy();
      instance = null;
    };
  }, [pathname]);

  return null;
}
