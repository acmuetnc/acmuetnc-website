"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  Eye,
  EyeOff,
  GitBranch,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trophy,
} from "lucide-react";
import type { ChapterEvent, GamathonEventInfo } from "@/data/events";
import {
  buildGameOptions,
  buildKnockoutBracket,
  buildTournamentShareQuery,
  isNamedPlayer,
  parseTournamentFromParams,
  recordMatchWinner,
  resolveGameOption,
  resolveMatchByIdOrIndex,
  type Combatant,
  type StagePhase,
  type TournamentMatch,
  type TournamentState,
} from "./types";
import { VsBracket } from "./vs-bracket";
import { VsCurtainProvider, useVsCurtain } from "./vs-curtain";
import { VsDirector } from "./vs-director";
import { VsStage } from "./vs-stage";

const STORAGE_KEY = "gamathon-vs-tournament-v3";

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

interface ApiTournamentResponse {
  ok?: boolean;
  tournament?: TournamentState;
  activeMatch?: { id?: string };
  view?: "stage" | "bracket";
  cleanStage?: boolean;
}

export function VsArenaClient(props: {
  eventInfo: GamathonEventInfo;
  tournaments: ChapterEvent[];
}) {
  return (
    <VsCurtainProvider>
      <VsArena {...props} />
    </VsCurtainProvider>
  );
}

function VsArena({
  eventInfo,
  tournaments,
}: {
  eventInfo: GamathonEventInfo;
  tournaments: ChapterEvent[];
}) {
  const curtain = useVsCurtain();
  const searchParams = useSearchParams();
  const queryKey = searchParams.toString();
  const games = useMemo(() => buildGameOptions(tournaments), [tournaments]);

  const initialParsed = useMemo(
    () => parseTournamentFromParams(new URLSearchParams(queryKey), games),
    [games, queryKey]
  );

  const [tournament, setTournament] = useState<TournamentState>(
    initialParsed.tournament
  );
  const [activeMatchId, setActiveMatchId] = useState<string>(
    () =>
      resolveMatchByIdOrIndex(
        initialParsed.tournament.matches,
        initialParsed.requestedMatchId
      ).id
  );
  const [view, setView] = useState<"stage" | "bracket">(initialParsed.view);
  const [phase, setPhase] = useState<StagePhase>("intro");
  const [showWalkout, setShowWalkout] = useState(true);
  const [playNonce, setPlayNonce] = useState(1);
  const [countdownNonce, setCountdownNonce] = useState(0);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [cleanStage, setCleanStage] = useState(initialParsed.cleanStage);
  const [cleanHintVisible, setCleanHintVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevQueryKeyRef = useRef(queryKey);

  // Hydrate via GET /api/gamathon/vs (or custom ?api= endpoint) when query params exist,
  // or restore the last saved tournament from localStorage when opened bare.
  useEffect(() => {
    let cancelled = false;
    const queryChanged = prevQueryKeyRef.current !== queryKey;
    prevQueryKeyRef.current = queryKey;
    const params = new URLSearchParams(queryKey);
    const customApi = params.get("api")?.trim();

    if (customApi || initialParsed.fromQuery) {
      const endpoint = customApi
        ? customApi
        : `/api/gamathon/vs?${queryKey}`;

      (async () => {
        try {
          const res = await fetch(endpoint, { cache: "no-store" });
          if (!res.ok) return;
          const payload = (await res.json()) as ApiTournamentResponse;
          if (cancelled || !payload?.tournament?.matches?.length) return;
          const nextT = payload.tournament;
          const nextMatch = resolveMatchByIdOrIndex(
            nextT.matches,
            params.get("match") || payload.activeMatch?.id || null
          );
          setTournament(nextT);
          setActiveMatchId(nextMatch.id);
          if (payload.view === "bracket" || payload.view === "stage") {
            setView(payload.view);
          }
          if (typeof payload.cleanStage === "boolean") {
            setCleanStage(payload.cleanStage);
          }
          if (queryChanged || customApi) {
            setShowWalkout(true);
            setPhase("intro");
            setPlayNonce((n) => n + 1);
          }
        } catch {
          // Fallback to synchronous initialParsed state already rendered
        } finally {
          if (!cancelled) setHydrated(true);
        }
      })();

      return () => {
        cancelled = true;
      };
    }

    // Bare /gamathon/vs visit -> restore last saved session from localStorage
    const raf = requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as TournamentState;
          if (saved && Array.isArray(saved.matches) && saved.matches.length > 0) {
            const sanitized: TournamentState = {
              ...saved,
              matches: saved.matches.map((m) => ({
                ...m,
                p1: { ...m.p1, photoUrl: null },
                p2: { ...m.p2, photoUrl: null },
              })),
            };
            setTournament(sanitized);
            setActiveMatchId(resolveMatchByIdOrIndex(sanitized.matches, null).id);
          }
        }
      } catch {
        // Ignore storage errors
      }
      setHydrated(true);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [initialParsed.fromQuery, queryKey]);

  // Persist tournament progress cleanly (stripping blob photo URLs)
  useEffect(() => {
    if (!hydrated) return;
    try {
      const serializable: TournamentState = {
        ...tournament,
        matches: tournament.matches.map((m) => ({
          ...m,
          p1: { ...m.p1, photoUrl: null },
          p2: { ...m.p2, photoUrl: null },
        })),
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, tournament]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const activeMatch = useMemo(
    () =>
      tournament.matches.find((m) => m.id === activeMatchId) ??
      tournament.matches[0],
    [activeMatchId, tournament.matches]
  );

  const activeGame = useMemo(
    () => resolveGameOption(games, activeMatch.gameSlug),
    [activeMatch.gameSlug, games]
  );

  const isTournament = tournament.matches.length > 1;

  const nextReadyMatch = useMemo(
    () =>
      tournament.matches.find(
        (m) => m.id !== activeMatch.id && m.status === "ready"
      ) ?? null,
    [activeMatch.id, tournament.matches]
  );

  const upNextLabel = nextReadyMatch
    ? `${nextReadyMatch.p1.name} vs ${nextReadyMatch.p2.name}`
    : null;

  const isGrandFinalWinner =
    Boolean(activeMatch.winner) &&
    (!activeMatch.nextMatchId || tournament.matches.length === 1);

  // Every change of screen goes through the shared curtain: it closes, the state
  // swaps while nothing can be seen, and the new screen is revealed.
  const triggerReplay = useCallback(() => {
    curtain.sweep(() => {
      setView("stage");
      setShowWalkout(true);
      setPhase("intro");
      setPlayNonce((n) => n + 1);
    });
  }, [curtain]);

  const triggerCountdown = useCallback(() => {
    curtain.sweep(() => {
      setView("stage");
      setShowWalkout(false);
      setPhase("countdown");
      setCountdownNonce((n) => n + 1);
    });
  }, [curtain]);

  const skipToLive = useCallback(() => {
    curtain.sweep(() => {
      setShowWalkout(false);
      setPhase("live");
    });
  }, [curtain]);

  const showBracketView = useCallback(() => {
    curtain.sweep(() => setView("bracket"));
  }, [curtain]);

  const toggleBracketView = useCallback(() => {
    curtain.sweep(() => setView((v) => (v === "bracket" ? "stage" : "bracket")));
  }, [curtain]);

  const handleWalkoutHandoff = useCallback(() => {
    setPhase("countdown");
    setCountdownNonce((n) => n + 1);
  }, []);

  const handleWalkoutComplete = useCallback(() => {
    setShowWalkout(false);
  }, []);

  const launchMatch = useCallback(
    (matchId: string) => {
      curtain.sweep(() => {
        setActiveMatchId(matchId);
        setView("stage");
        setShowWalkout(true);
        setPhase("intro");
        setPlayNonce((n) => n + 1);
      });
    },
    [curtain]
  );

  const toggleCleanStage = useCallback(() => {
    setCleanStage((prev) => {
      const next = !prev;
      if (next) {
        setDirectorOpen(false);
        setCleanHintVisible(true);
        if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
        hintTimerRef.current = setTimeout(
          () => setCleanHintVisible(false),
          2400
        );
      }
      return next;
    });
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked
    }
  }, []);

  const handleUpdateMatch = useCallback(
    (patch: Partial<TournamentMatch>) => {
      setTournament((prev) => ({
        ...prev,
        gameSlug:
          prev.matches.length === 1 && patch.gameSlug
            ? patch.gameSlug
            : prev.gameSlug,
        bestOf:
          prev.matches.length === 1 && patch.bestOf
            ? patch.bestOf
            : prev.bestOf,
        matches: prev.matches.map((m) =>
          m.id === activeMatch.id ? { ...m, ...patch } : m
        ),
      }));
    },
    [activeMatch.id]
  );

  const handleUpdateCombatant = useCallback(
    (side: "p1" | "p2", patch: Partial<Combatant>) => {
      setTournament((prev) => ({
        ...prev,
        matches: prev.matches.map((m) => {
          if (m.id !== activeMatch.id) return m;
          const prevUrl = m[side].photoUrl;
          if (
            patch.photoUrl !== undefined &&
            prevUrl &&
            prevUrl.startsWith("blob:") &&
            prevUrl !== patch.photoUrl
          ) {
            URL.revokeObjectURL(prevUrl);
          }
          return {
            ...m,
            [side]: { ...m[side], ...patch },
          };
        }),
      }));
    },
    [activeMatch.id]
  );

  const handleSwapSides = useCallback(() => {
    setTournament((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === activeMatch.id
          ? {
              ...m,
              p1: m.p2,
              p2: m.p1,
              score1: m.score2,
              score2: m.score1,
              winner:
                m.winner === "p1" ? "p2" : m.winner === "p2" ? "p1" : null,
            }
          : m
      ),
    }));
  }, [activeMatch.id]);

  const handleScorePoint = useCallback(
    (side: "p1" | "p2") => {
      const needed = Math.ceil(activeMatch.bestOf / 2);
      const nextS1 = side === "p1" ? activeMatch.score1 + 1 : activeMatch.score1;
      const nextS2 = side === "p2" ? activeMatch.score2 + 1 : activeMatch.score2;

      if ((side === "p1" && nextS1 >= needed) || (side === "p2" && nextS2 >= needed)) {
        // The deciding point: the result screen is revealed by the curtain.
        curtain.sweep(() =>
          setTournament((prev) => {
            const scored: TournamentState = {
              ...prev,
              matches: prev.matches.map((m) =>
                m.id === activeMatch.id
                  ? { ...m, score1: nextS1, score2: nextS2 }
                  : m
              ),
            };
            return recordMatchWinner(scored, activeMatch.id, side);
          })
        );
      } else {
        setTournament((prev) => ({
          ...prev,
          matches: prev.matches.map((m) =>
            m.id === activeMatch.id
              ? { ...m, score1: nextS1, score2: nextS2 }
              : m
          ),
        }));
      }
    },
    [
      activeMatch.bestOf,
      activeMatch.id,
      activeMatch.score1,
      activeMatch.score2,
      curtain,
    ]
  );

  const handleDeclareWinner = useCallback(
    (side: "p1" | "p2") => {
      curtain.sweep(() =>
        setTournament((prev) => recordMatchWinner(prev, activeMatch.id, side))
      );
    },
    [activeMatch.id, curtain]
  );

  const handleResetMatchResult = useCallback(() => {
    curtain.sweep(() => {
      setTournament((prev) => ({
        ...prev,
        champion: !activeMatch.nextMatchId ? null : prev.champion,
        matches: prev.matches.map((m) =>
          m.id === activeMatch.id
            ? {
                ...m,
                score1: 0,
                score2: 0,
                winner: null,
                status:
                  isNamedPlayer(m.p1.name) && isNamedPlayer(m.p2.name)
                    ? "ready"
                    : "pending",
              }
            : m
        ),
      }));
      setView("stage");
      setShowWalkout(true);
      setPhase("intro");
      setPlayNonce((n) => n + 1);
    });
  }, [activeMatch.id, activeMatch.nextMatchId, curtain]);

  const handleCreateBracket = useCallback(
    (players: string[], title: string) => {
      curtain.sweep(() => {
        const nextBracket = buildKnockoutBracket({
          title,
          gameSlug: activeGame.slug,
          bestOf: activeMatch.bestOf,
          players,
        });
        setTournament(nextBracket);
        setActiveMatchId(resolveMatchByIdOrIndex(nextBracket.matches, null).id);
        setView(nextBracket.matches.length > 1 ? "bracket" : "stage");
        setShowWalkout(true);
        setPhase("intro");
        setPlayNonce((n) => n + 1);
      });
    },
    [activeGame.slug, activeMatch.bestOf, curtain]
  );

  const handleCopyShareLink = useCallback(async (): Promise<boolean> => {
    try {
      const qs = buildTournamentShareQuery(tournament, {
        matchId: view === "stage" && isTournament ? activeMatch.id : undefined,
        cleanStage: view === "stage",
      });
      const url = `${window.location.origin}${window.location.pathname}?${qs}`;
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }, [activeMatch.id, isTournament, tournament, view]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // A held key would restart the curtain over and over.
      if (e.repeat) return;

      if (e.key === "Escape") {
        if (directorOpen) {
          setDirectorOpen(false);
        } else if (phase === "intro" || phase === "countdown") {
          skipToLive();
        } else if (cleanStage) {
          setCleanStage(false);
        }
        return;
      }

      if (isTypingElement(e.target)) return;

      const key = e.key.toLowerCase();
      if (e.code === "Space" || key === "r") {
        e.preventDefault();
        triggerReplay();
      } else if (key === "g") {
        e.preventDefault();
        triggerCountdown();
      } else if (key === "b" && isTournament) {
        e.preventDefault();
        toggleBracketView();
      } else if (key === "e") {
        e.preventDefault();
        setCleanStage(false);
        setDirectorOpen((v) => !v);
      } else if (key === "s") {
        e.preventDefault();
        handleSwapSides();
      } else if (key === "h") {
        e.preventDefault();
        toggleCleanStage();
      } else if (key === "f") {
        e.preventDefault();
        void toggleFullscreen();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    cleanStage,
    directorOpen,
    handleSwapSides,
    isTournament,
    phase,
    skipToLive,
    toggleBracketView,
    toggleCleanStage,
    toggleFullscreen,
    triggerCountdown,
    triggerReplay,
  ]);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, []);

  return (
    <main className="relative min-h-svh w-full overflow-hidden bg-[#0a0624]">
      {view === "bracket" ? (
        <VsBracket
          tournament={tournament}
          games={games}
          activeMatchId={activeMatch.id}
          eventInfo={eventInfo}
          onLaunchMatch={launchMatch}
          onOpenSetup={() => setDirectorOpen(true)}
          onCopyTournamentLink={handleCopyShareLink}
        />
      ) : (
        <>
          <VsStage
            match={activeMatch}
            game={activeGame}
            tournamentTitle={tournament.title}
            isTournament={isTournament}
            upNextLabel={upNextLabel}
            eventInfo={eventInfo}
            playNonce={playNonce}
            countdownNonce={countdownNonce}
            phase={phase}
            showWalkout={showWalkout}
            onPhaseChange={setPhase}
            onWalkoutHandoff={handleWalkoutHandoff}
            onWalkoutComplete={handleWalkoutComplete}
            cleanStage={cleanStage}
            isGrandFinalWinner={isGrandFinalWinner}
          />

          {!cleanStage ? (
            <div className="pointer-events-none fixed inset-x-0 bottom-[66px] z-[45] flex justify-center px-3 sm:bottom-[76px]">
              <div
                role="toolbar"
                aria-label="Stage playback controls"
                className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/20 bg-[#0c0728]/95 p-1.5 shadow-[0_14px_40px_rgba(4,2,18,0.82)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-1.5 sm:overflow-visible"
              >
                {isTournament ? (
                  <button
                    type="button"
                    onClick={showBracketView}
                    title="Open tournament bracket (B)"
                    className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3 text-xs font-bold text-white hover:border-[#ffc2a9] hover:text-[#ffc2a9]"
                  >
                    <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Bracket</span>
                  </button>
                ) : (
                  <Link
                    href="/gamathon"
                    title="Back to Gamathon 4.0"
                    aria-label="Back to Gamathon 4.0"
                    className="gamathon-vs-control-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}

                {activeMatch.winner ? (
                  <>
                    {nextReadyMatch && (
                      <button
                        type="button"
                        onClick={() => launchMatch(nextReadyMatch.id)}
                        className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-[#ff2e88] px-4 text-xs font-extrabold text-white shadow-[0_4px_16px_rgba(255,46,136,0.45)] hover:bg-[#ff4697]"
                      >
                        <span>Next match</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetMatchResult}
                      className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3 text-xs font-bold text-white hover:border-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Rematch</span>
                    </button>
                  </>
                ) : phase === "live" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleScorePoint("p1")}
                      className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#ff2e88] px-3.5 text-xs font-extrabold text-white hover:bg-[#ff4697]"
                    >
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{activeMatch.bestOf > 1 ? "P1 +1" : "P1 wins"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleScorePoint("p2")}
                      className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#3b82f6] px-3.5 text-xs font-extrabold text-white hover:bg-[#60a5fa]"
                    >
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{activeMatch.bestOf > 1 ? "P2 +1" : "P2 wins"}</span>
                    </button>

                    {activeMatch.bestOf > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDeclareWinner("p1")}
                          className="gamathon-vs-control-btn hidden h-9 shrink-0 cursor-pointer items-center rounded-full border border-[#ff2e88]/60 px-3 text-xs font-bold text-[#ffc2a9] hover:bg-[#ff2e88]/20 md:inline-flex"
                        >
                          P1 wins
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclareWinner("p2")}
                          className="gamathon-vs-control-btn hidden h-9 shrink-0 cursor-pointer items-center rounded-full border border-[#38bdf8]/60 px-3 text-xs font-bold text-[#93c5fd] hover:bg-[#3b82f6]/20 md:inline-flex"
                        >
                          P2 wins
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={triggerReplay}
                      title="Replay walkout and countdown (Space)"
                      className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3 text-xs font-bold text-white hover:border-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replay</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={triggerReplay}
                      title="Replay walkout and countdown (Space)"
                      className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-xs font-extrabold text-[#18104a] hover:bg-[#ffc2a9] sm:px-3.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replay</span>
                    </button>

                    <button
                      type="button"
                      onClick={
                        phase === "countdown" ? skipToLive : triggerCountdown
                      }
                      title={
                        phase === "countdown"
                          ? "Skip straight to live VS stage (Esc)"
                          : "Run 3-2-1 match countdown (G)"
                      }
                      className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#ff2e88] px-3.5 text-xs font-extrabold text-white shadow-[0_4px_16px_rgba(255,46,136,0.45)] hover:bg-[#ff4697]"
                    >
                      <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {phase === "countdown" ? "Skip to live" : "Countdown"}
                      </span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setDirectorOpen(true)}
                  title="Change game or player names (E)"
                  className="gamathon-vs-control-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3 text-xs font-bold text-white hover:border-[#ffc2a9] hover:text-[#ffc2a9] sm:px-3.5"
                >
                  <SlidersHorizontal
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  />
                  <span>Setup</span>
                </button>

                <button
                  type="button"
                  onClick={handleSwapSides}
                  title="Swap P1 and P2 sides (S)"
                  aria-label="Swap P1 and P2 sides"
                  className="gamathon-vs-control-btn hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white hover:text-white sm:inline-flex"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={toggleCleanStage}
                  title="Hide controls for projector / OBS (H)"
                  aria-label="Hide controls for clean stage view"
                  className="gamathon-vs-control-btn inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white hover:text-white"
                >
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  title={
                    isFullscreen ? "Exit fullscreen (F)" : "Enter fullscreen (F)"
                  }
                  aria-label={
                    isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                  }
                  className="gamathon-vs-control-btn hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/80 hover:border-white hover:text-white sm:inline-flex"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="group fixed bottom-[72px] right-4 z-[45]">
              <button
                type="button"
                onClick={toggleCleanStage}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-[#0c0728]/85 px-3 text-xs font-bold text-white opacity-0 backdrop-blur-md transition-opacity duration-200 focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Show controls
              </button>
            </div>
          )}

          {cleanHintVisible && (
            <div
              role="status"
              className="pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full border border-white/20 bg-[#0c0728]/92 px-4 py-2 text-xs font-semibold text-white/90 shadow-xl backdrop-blur-md"
            >
              Clean stage active — press{" "}
              <kbd className="font-mono text-[#ffc2a9]">H</kbd> or{" "}
              <kbd className="font-mono text-[#ffc2a9]">Esc</kbd> to show controls
            </div>
          )}
        </>
      )}

      <VsDirector
        open={directorOpen}
        onClose={() => setDirectorOpen(false)}
        games={games}
        match={activeMatch}
        activeGame={activeGame}
        onUpdateMatch={handleUpdateMatch}
        onUpdateCombatant={handleUpdateCombatant}
        onSwapSides={handleSwapSides}
        onCreateBracket={handleCreateBracket}
        onPlayIntro={triggerReplay}
        onCopyShareLink={handleCopyShareLink}
      />
    </main>
  );
}
