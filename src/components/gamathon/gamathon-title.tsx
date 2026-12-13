"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export const GAMATHON_TITLE_GRADIENT_STOPS: readonly [number, string][] = [
  [0, "#FFC1A8"],
  [0.27, "#FFC1A8"],
  [0.34, "#FFABA3"],
  [0.43, "#FF6293"],
  [0.5, "#FF308C"],
  [0.535, "#6F38BD"],
  [0.557, "#7938B9"],
  [0.645, "#DB3297"],
  [0.7, "#FF2E89"],
  [1, "#FF2E89"],
];

interface GamathonTitleProps {
  as?: "h1" | "h2" | "h3" | "span" | "p";
  /** Single title string whose wrapped visual lines are auto-detected and alternately tilted (+1deg / -1deg). */
  text?: string;
  /** Explicit lines rendered one per row with alternating tilt (+1deg / -1deg / +1deg ...). */
  lines?: string[];
  id?: string;
  className?: string;
  lineClassName?: string;
  /** Initial rotation sign: -1 => -1deg first (default), 1 => +1deg first. */
  startSign?: 1 | -1;
  ariaLive?: "polite" | "assertive" | "off";
}

export function GamathonTitle({
  as: Tag = "h2",
  text,
  lines,
  id,
  className = "",
  lineClassName = "",
  startSign = -1,
  ariaLive,
}: GamathonTitleProps) {
  const isExplicit = Boolean(lines && lines.length > 0);
  const rawText = text ?? "";
  const words = useMemo(
    () => (isExplicit ? [] : rawText.trim().split(/\s+/).filter(Boolean)),
    [isExplicit, rawText]
  );

  const rootRef = useRef<HTMLElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);
  const [measured, setMeasured] = useState<{ source: string; lines: string[] }>(
    () => ({ source: rawText, lines: rawText ? [rawText] : [] })
  );

  const measure = useCallback(() => {
    if (isExplicit || words.length <= 1) return;
    const probe = measureRef.current;
    if (!probe) return;
    const wordEls = Array.from(probe.querySelectorAll<HTMLElement>("[data-word]"));
    if (wordEls.length !== words.length) return;

    const grouped: string[] = [];
    let currentTop: number | null = null;
    let currentLine: string[] = [];

    for (let i = 0; i < wordEls.length; i++) {
      const top = wordEls[i].offsetTop;
      if (currentTop === null || Math.abs(top - currentTop) <= 6) {
        if (currentTop === null) currentTop = top;
        currentLine.push(words[i]);
      } else {
        grouped.push(currentLine.join(" "));
        currentTop = top;
        currentLine = [words[i]];
      }
    }
    if (currentLine.length > 0) {
      grouped.push(currentLine.join(" "));
    }

    setMeasured((prev) => {
      if (
        prev.source === rawText &&
        prev.lines.length === grouped.length &&
        prev.lines.every((l, idx) => l === grouped[idx])
      ) {
        return prev;
      }
      return { source: rawText, lines: grouped };
    });
  }, [isExplicit, rawText, words]);

  useEffect(() => {
    if (isExplicit || words.length <= 1) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) measure();
    };

    const raf = requestAnimationFrame(run);
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(run) : null;
    if (observer && rootRef.current) {
      observer.observe(rootRef.current);
    }
    document.fonts?.ready.then(run).catch(() => {});

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [isExplicit, measure, words.length]);

  const resolvedLines = isExplicit
    ? lines!
    : words.length <= 1
      ? rawText
        ? [rawText]
        : []
      : measured.source === rawText && measured.lines.length > 0
        ? measured.lines
        : [rawText];

  return (
    <Tag
      ref={(node) => {
        rootRef.current = node;
      }}
      id={id}
      aria-live={ariaLive}
      className={`relative ${className}`}
    >
      {!isExplicit && words.length > 1 && (
        <span
          ref={measureRef}
          aria-hidden="true"
          className="pointer-events-none invisible absolute inset-x-0 top-0 select-none"
        >
          {words.map((word, idx) => (
            <span key={`${idx}-${word}`}>
              <span data-word="" className="inline-block">
                {word}
              </span>
              {idx < words.length - 1 ? " " : ""}
            </span>
          ))}
        </span>
      )}
      {resolvedLines.map((line, idx) => {
        const deg = idx % 2 === 0 ? startSign : -startSign;
        return (
          <span key={`${idx}-${line}`}>
            <span
              className={`gamathon-sunset-text block w-fit origin-center ${lineClassName}`}
              style={{ rotate: `${deg}deg` }}
            >
              {line}
            </span>
            {idx < resolvedLines.length - 1 ? (
              <span className="sr-only"> </span>
            ) : null}
          </span>
        );
      })}
    </Tag>
  );
}
