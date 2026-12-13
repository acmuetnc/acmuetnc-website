"use client";

import type { ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";

const STAGE_SEGMENTS = new Set(["vs"]);

export function GamathonChrome({
  navbar,
  footer,
  children,
}: {
  navbar: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const segment = useSelectedLayoutSegment();
  const isStageRoute = segment !== null && STAGE_SEGMENTS.has(segment);

  if (isStageRoute) {
    return (
      <div className="relative z-10 flex min-h-svh flex-1 flex-col">
        {children}
      </div>
    );
  }

  return (
    <>
      {navbar}
      <div className="relative z-10 flex-1 flex flex-col pt-[68px] lg:pt-[74px]">
        {children}
      </div>
      {footer}
    </>
  );
}
