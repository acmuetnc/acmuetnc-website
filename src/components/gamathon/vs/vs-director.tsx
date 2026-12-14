"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  ImagePlus,
  Play,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AdminRegistration } from "@/components/admin/admin-types";
import {
  BEST_OF_OPTIONS,
  ROUND_PRESETS,
  type Combatant,
  type TournamentMatch,
  type VsGameOption,
} from "./types";

interface VsDirectorProps {
  open: boolean;
  onClose: () => void;
  games: VsGameOption[];
  match: TournamentMatch;
  activeGame: VsGameOption;
  onUpdateMatch: (patch: Partial<TournamentMatch>) => void;
  onUpdateCombatant: (side: "p1" | "p2", patch: Partial<Combatant>) => void;
  onSwapSides: () => void;
  onCreateBracket: (players: string[], title: string) => void;
  onPlayIntro: () => void;
  onCopyShareLink: () => Promise<boolean>;
}

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-white/15 bg-[#120b3b]/85 px-3.5 text-base font-semibold text-white placeholder:text-white/40 transition-colors duration-150 focus:border-[#ffc2a9] focus:outline-none";

function PlayerField({
  side,
  label,
  badgeClass,
  placeholder,
  combatant,
  onChange,
}: {
  side: "p1" | "p2";
  label: string;
  badgeClass: string;
  placeholder: string;
  combatant: Combatant;
  onChange: (patch: Partial<Combatant>) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={`vs-${side}-name`}
          className="inline-flex items-center gap-2 text-xs font-bold text-white/85"
        >
          <span
            className={`inline-flex h-5 items-center rounded px-1.5 font-mono text-[10px] font-bold text-white ${badgeClass}`}
          >
            {side.toUpperCase()}
          </span>
          {label}
        </label>

        <div className="flex items-center gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onChange({ photoUrl: URL.createObjectURL(file) });
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="gamathon-vs-control-btn inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 text-[11px] font-semibold text-white/75 hover:border-[#ffc2a9] hover:text-[#ffc2a9]"
          >
            <ImagePlus className="h-3 w-3" aria-hidden="true" />
            {combatant.photoUrl ? "Photo set" : "Photo"}
          </button>
          {combatant.photoUrl && (
            <button
              type="button"
              onClick={() => onChange({ photoUrl: null })}
              aria-label={`Remove ${label} photo`}
              className="gamathon-vs-control-btn inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-white/65 hover:border-[#fca5a5] hover:text-[#fca5a5]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <input
        id={`vs-${side}-name`}
        type="text"
        value={combatant.name}
        onChange={(e) => onChange({ name: e.target.value })}
        placeholder={placeholder}
        className={INPUT_CLASS}
      />
    </div>
  );
}

export function VsDirector({
  open,
  onClose,
  games,
  match,
  activeGame,
  onUpdateMatch,
  onUpdateCombatant,
  onSwapSides,
  onCreateBracket,
  onPlayIntro,
  onCopyShareLink,
}: VsDirectorProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [registrations, setRegistrations] = useState<AdminRegistration[]>([]);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rosterQuery, setRosterQuery] = useState("");
  const [rosterChecked, setRosterChecked] = useState(false);
  const [bracketBuilderOpen, setBracketBuilderOpen] = useState(false);
  const [bracketPlayersText, setBracketPlayersText] = useState("");

  useEffect(() => {
    if (!open || rosterChecked) return;
    let active = true;

    (async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          if (active) setRosterChecked(true);
          return;
        }
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) {
          if (active) setRosterChecked(true);
          return;
        }
        const res = await fetch("/api/admin/registrations", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) setRosterChecked(true);
          return;
        }
        const payload = await res.json();
        if (active && Array.isArray(payload.registrations)) {
          const verified = (payload.registrations as AdminRegistration[]).filter(
            (r) =>
              r.paymentStatus === "PAYMENT_VERIFIED" ||
              r.paymentStatus === "FREE_CONFIRMED"
          );
          setRegistrations(verified);
        }
      } catch {
        // Optional when admin is logged in
      } finally {
        if (active) setRosterChecked(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [open, rosterChecked]);

  const matchingRegistrations = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    const byGame = registrations.filter(
      (r) =>
        r.eventId === activeGame.id ||
        r.eventName.toLowerCase() === activeGame.name.toLowerCase()
    );
    const pool = byGame.length > 0 ? byGame : registrations;
    if (!q) return pool.slice(0, 12);
    return pool
      .filter((r) =>
        [r.fullName, r.teamName ?? "", r.passCode]
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 12);
  }, [registrations, activeGame, rosterQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onClose();
    onPlayIntro();
  };

  const handleCopy = async () => {
    const ok = await onCopyShareLink();
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleGenerateBracket = () => {
    const players = bracketPlayersText
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (players.length < 2) return;
    onCreateBracket(players, `${activeGame.name} Championship`);
    setBracketPlayersText("");
    setBracketBuilderOpen(false);
    onClose();
  };

  return (
    <div
      aria-hidden={!open}
      className={`fixed inset-0 z-[60] flex justify-end transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
        open
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0"
      }`}
    >
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        aria-label="Close match setup"
        onClick={onClose}
        className="flex-1 cursor-default bg-[#090520]/60 backdrop-blur-[3px]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Match setup"
        className="relative flex h-full w-full max-w-[400px] flex-col border-l border-white/15 bg-[#150e42]/96 text-white shadow-[-24px_0_64px_rgba(6,3,24,0.7)] backdrop-blur-xl transition-transform duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform"
        style={{
          transform: open ? "translate3d(0, 0, 0)" : "translate3d(100%, 0, 0)",
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/15 px-5 py-4">
          <h2 className="text-base font-extrabold tracking-tight text-white">
            Match setup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match setup"
            className="gamathon-vs-control-btn inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white/80 hover:border-white hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* 1. Game */}
            <div>
              <p className="mb-2 text-xs font-bold text-white/80">Game</p>
              <div className="flex flex-wrap gap-1.5">
                {games.map((g) => {
                  const selected = g.slug === activeGame.slug;
                  return (
                    <button
                      key={g.slug}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onUpdateMatch({ gameSlug: g.slug })}
                      className={`gamathon-vs-control-btn h-8 cursor-pointer rounded-full border px-3 text-xs font-bold ${
                        selected
                          ? "border-white bg-white text-[#24196b]"
                          : "border-white/18 bg-white/5 text-white/85 hover:border-white/45"
                      }`}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Player Names */}
            <div className="space-y-3.5 rounded-2xl border border-white/12 bg-[#1c1359]/55 p-4">
              <PlayerField
                side="p1"
                label="Player 1"
                badgeClass="bg-[#ff2e88]"
                placeholder="Ali Raza"
                combatant={match.p1}
                onChange={(patch) => onUpdateCombatant("p1", patch)}
              />

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onSwapSides}
                  className="gamathon-vs-control-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/18 bg-white/6 px-3.5 text-xs font-bold text-white/90 hover:border-[#ffc2a9] hover:text-[#ffc2a9]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                  Swap sides
                </button>
              </div>

              <PlayerField
                side="p2"
                label="Player 2"
                badgeClass="bg-[#3b82f6]"
                placeholder="Hamza Tariq"
                combatant={match.p2}
                onChange={(patch) => onUpdateCombatant("p2", patch)}
              />
            </div>

            {/* 3. Optional Round & Series */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-white/80">Series</p>
                <div className="flex gap-1.5">
                  {BEST_OF_OPTIONS.map((bo) => (
                    <button
                      key={bo}
                      type="button"
                      aria-pressed={match.bestOf === bo}
                      onClick={() => onUpdateMatch({ bestOf: bo })}
                      className={`gamathon-vs-control-btn h-7 cursor-pointer rounded-full border px-3 font-mono text-xs font-bold ${
                        match.bestOf === bo
                          ? "border-[#ffc2a9] bg-[#ffc2a9] text-[#18104a]"
                          : "border-white/15 bg-white/5 text-white/80 hover:border-white/40"
                      }`}
                    >
                      BO{bo}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-bold text-white/80">
                  Round (optional)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ROUND_PRESETS.map((preset) => {
                    const active = match.round === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onUpdateMatch({ round: active ? "" : preset })
                        }
                        className={`gamathon-vs-control-btn h-8 cursor-pointer rounded-full border px-3 text-xs font-bold ${
                          active
                            ? "border-[#ffc2a9] bg-[#ffc2a9] text-[#18104a]"
                            : "border-white/15 bg-white/5 text-white/80 hover:border-white/40"
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Optional Quick Bracket Builder */}
            <div className="rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
              <button
                type="button"
                onClick={() => setBracketBuilderOpen((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-bold text-white/85"
              >
                <span className="inline-flex items-center gap-2">
                  <Trophy
                    className="h-3.5 w-3.5 text-[#ffc2a9]"
                    aria-hidden="true"
                  />
                  Quick knockout bracket
                </span>
                <span className="text-white/55">
                  {bracketBuilderOpen ? "Hide" : "Open"}
                </span>
              </button>

              {bracketBuilderOpen && (
                <div className="mt-3 space-y-2.5">
                  <textarea
                    rows={3}
                    value={bracketPlayersText}
                    onChange={(e) => setBracketPlayersText(e.target.value)}
                    placeholder="Paste 4 or 8 player names separated by commas or new lines..."
                    className="w-full rounded-lg border border-white/15 bg-[#120b3b]/85 p-2.5 text-xs font-medium text-white placeholder:text-white/40 focus:border-[#ffc2a9] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateBracket}
                    className="gamathon-vs-control-btn inline-flex h-8 w-full cursor-pointer items-center justify-center rounded-lg bg-white text-xs font-extrabold text-[#18104a] hover:bg-[#ffc2a9]"
                  >
                    Build bracket for {activeGame.name}
                  </button>
                </div>
              )}
            </div>

            {/* Optional Admin Roster Picker */}
            {registrations.length > 0 && (
              <div className="rounded-xl border border-[#34d399]/30 bg-[#0e2a28]/45 p-3.5">
                <button
                  type="button"
                  onClick={() => setRosterOpen((v) => !v)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-bold text-[#6ee7b7]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Pick from registrations ({registrations.length})
                  </span>
                  <span>{rosterOpen ? "Hide" : "Open"}</span>
                </button>

                {rosterOpen && (
                  <div className="mt-3 space-y-2">
                    <input
                      type="search"
                      value={rosterQuery}
                      onChange={(e) => setRosterQuery(e.target.value)}
                      placeholder={`Search ${activeGame.name} players...`}
                      className="h-9 w-full rounded-lg border border-white/15 bg-[#120b3b]/85 px-3 text-xs font-medium text-white placeholder:text-white/40 focus:border-[#ffc2a9] focus:outline-none"
                    />
                    <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                      {matchingRegistrations.map((reg) => (
                        <li
                          key={reg.passCode}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[#120b3b]/80 px-2.5 py-2 text-xs"
                        >
                          <span className="truncate font-bold text-white">
                            {reg.teamName || reg.fullName}
                          </span>
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCombatant("p1", {
                                  name: reg.teamName?.trim() || reg.fullName,
                                })
                              }
                              className="cursor-pointer rounded bg-[#ff2e88] px-2 py-1 font-mono text-[10px] font-bold text-white"
                            >
                              P1
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateCombatant("p2", {
                                  name: reg.teamName?.trim() || reg.fullName,
                                })
                              }
                              className="cursor-pointer rounded bg-[#3b82f6] px-2 py-1 font-mono text-[10px] font-bold text-white"
                            >
                              P2
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-white/55">
              Shortcuts: <span className="font-mono text-[#ffc2a9]">Space</span>{" "}
              replay · <span className="font-mono text-[#ffc2a9]">G</span> 3-2-1 ·{" "}
              <span className="font-mono text-[#ffc2a9]">B</span> bracket ·{" "}
              <span className="font-mono text-[#ffc2a9]">H</span> clean ·{" "}
              <span className="font-mono text-[#ffc2a9]">F</span> fullscreen
            </p>
          </div>

          <div className="flex items-center gap-2.5 border-t border-white/15 bg-[#120b3b]/95 px-5 py-4">
            <button
              type="submit"
              className="gamathon-vs-control-btn inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2e88] to-[#ff6b4a] px-5 text-sm font-extrabold text-white shadow-[0_8px_24px_rgba(255,46,136,0.4)]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Play face-off
            </button>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="gamathon-vs-control-btn inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/8 px-4 text-xs font-bold text-white hover:border-white"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-[#34d399]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Link
                </>
              )}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
