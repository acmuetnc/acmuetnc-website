"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { ChapterEvent } from "@/data/events";
import {
  deriveEligibilityLabel,
  deriveFeeNote,
  deriveFormatLabel,
  deriveTeamMode,
  slugifyGameSlug,
} from "@/lib/gamathon-config-types";

import { Btn, EYEBROW, INPUT, IconBtn, LinkBtn, SURFACE, cx } from "./admin-ui";

const LABEL = `mb-1.5 block ${EYEBROW}`;
const CARD = `${SURFACE} p-5 sm:p-6`;
const CARD_TITLE =
  "font-founders text-[26px] font-semibold uppercase leading-none tracking-[-0.01em] text-[#F1F1F1]";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

type PlayerPreset = "1" | "2" | "4" | "5" | "custom";

const PLAYER_PRESETS: { value: PlayerPreset; label: string; size?: number }[] = [
  { value: "1", label: "1 · Solo", size: 1 },
  { value: "2", label: "2 · Duo", size: 2 },
  { value: "4", label: "4 · Squad", size: 4 },
  { value: "5", label: "5 · Squad", size: 5 },
  { value: "custom", label: "Custom" },
];

function detectPlayerPreset(min: number, max: number): PlayerPreset {
  if (min === 1 && max === 1) return "1";
  if (min === 2 && max === 2) return "2";
  if (min === 4 && max === 4) return "4";
  if (min === 5 && max === 5) return "5";
  return "custom";
}

interface GamathonGameEditorProps {
  initialGame: ChapterEvent;
  isNew: boolean;
  accessToken: string;
  saving: boolean;
  onCancel: () => void;
  onSaveGame: (game: ChapterEvent, publishImmediately: boolean) => void;
}

export function GamathonGameEditor({
  initialGame,
  isNew,
  accessToken,
  saving,
  onCancel,
  onSaveGame,
}: GamathonGameEditorProps) {
  const [game, setGame] = useState<ChapterEvent>(() => ({
    ...initialGame,
    highlights: [...initialGame.highlights],
    rules: [...initialGame.rules],
    ruleBook: initialGame.ruleBook?.pdfHref
      ? {
        pdfHref: initialGame.ruleBook.pdfHref,
        pdfFilename: initialGame.ruleBook.pdfFilename,
      }
      : undefined,
  }));

  const [isFree, setIsFree] = useState(
    () => !initialGame.feeIsTbd && initialGame.feePkr === 0
  );
  const [feeText, setFeeText] = useState(() =>
    initialGame.feePkr > 0 ? String(initialGame.feePkr) : "300"
  );
  const [customPlayers, setCustomPlayers] = useState(
    () => detectPlayerPreset(initialGame.minTeamSize, initialGame.maxTeamSize) === "custom"
  );
  const [uploadingCover, setUploadingCover] = useState(false);
  const [draggingCover, setDraggingCover] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [draggingPdf, setDraggingPdf] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const activePreset: PlayerPreset = customPlayers
    ? "custom"
    : detectPlayerPreset(game.minTeamSize, game.maxTeamSize);

  const update = <K extends keyof ChapterEvent>(
    key: K,
    value: ChapterEvent[K]
  ) => {
    setFormError(null);
    setGame((prev) => ({ ...prev, [key]: value }));
  };

  const handleNameChange = (value: string) => {
    setFormError(null);
    setGame((prev) => {
      const nextSlug = slugifyGameSlug(value);
      return {
        ...prev,
        name: value,
        shortName: value,
        slug: nextSlug,
        id: isNew && nextSlug ? `gamathon-${nextSlug}` : prev.id,
      };
    });
  };

  const applyTeamSizes = (min: number, max: number) => {
    const lo = Math.max(1, Math.min(10, Math.round(min)));
    const hi = Math.max(lo, Math.min(10, Math.round(max)));
    const teamMode = deriveTeamMode(lo, hi);
    setGame((prev) => ({
      ...prev,
      minTeamSize: lo,
      maxTeamSize: hi,
      teamMode,
      formatLabel: deriveFormatLabel(lo, hi),
      feeNote: deriveFeeNote({
        feeIsTbd: prev.feeIsTbd,
        feePkr: prev.feePkr,
        interUniversity: prev.interUniversity,
        teamMode,
      }),
    }));
  };

  const handlePresetClick = (preset: (typeof PLAYER_PRESETS)[number]) => {
    if (preset.value === "custom") {
      setCustomPlayers(true);
      return;
    }
    setCustomPlayers(false);
    if (preset.size) applyTeamSizes(preset.size, preset.size);
  };

  const handleIntraCampusToggle = (intraCampusOnly: boolean) => {
    const interUniversity = !intraCampusOnly;
    setGame((prev) => ({
      ...prev,
      interUniversity,
      eligibilityLabel: deriveEligibilityLabel(interUniversity),
      feeNote: deriveFeeNote({
        feeIsTbd: prev.feeIsTbd,
        feePkr: prev.feePkr,
        interUniversity,
        teamMode: prev.teamMode,
      }),
    }));
  };

  const handleFreeToggle = (free: boolean) => {
    setFormError(null);
    setIsFree(free);
    const parsed = Math.max(50, Math.round(Number(feeText) || 300));
    if (!free) setFeeText(String(parsed));
    setGame((prev) => {
      const feePkr = free ? 0 : parsed;
      return {
        ...prev,
        feeIsTbd: false,
        feePkr,
        feeNote: deriveFeeNote({
          feeIsTbd: false,
          feePkr,
          interUniversity: prev.interUniversity,
          teamMode: prev.teamMode,
        }),
      };
    });
  };

  const handleTbdToggle = (tbd: boolean) => {
    setFormError(null);
    setGame((prev) => ({
      ...prev,
      feeIsTbd: tbd,
      feeNote: deriveFeeNote({
        feeIsTbd: tbd,
        feePkr: isFree ? 0 : prev.feePkr,
        interUniversity: prev.interUniversity,
        teamMode: prev.teamMode,
      }),
    }));
  };

  const uploadAsset = async (file: File, kind: "cover" | "rulebook" | "sponsor-logo") => {
    setUploadError(null);
    if (kind === "rulebook") {
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        setUploadError("Rule book must be a PDF file.");
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        setUploadError("Rule book PDF exceeds 15 MB limit.");
        return;
      }
    } else {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setUploadError("Image must be PNG, JPG, or WebP.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setUploadError("Image exceeds 5 MB limit.");
        return;
      }
    }

    const setBusy =
      kind === "cover" ? setUploadingCover : kind === "sponsor-logo" ? setUploadingLogo : setUploadingPdf;
    setBusy(true);

    try {
      const fd = new FormData();
      fd.set("kind", kind);
      fd.set("slug", game.slug || slugifyGameSlug(game.name) || "game");
      fd.set("file", file);

      const res = await fetch("/api/admin/gamathon/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || "Upload failed.");
        return;
      }

      if (kind === "cover") {
        update("image", data.url);
      } else if (kind === "sponsor-logo") {
        update("sponsorLogo", data.url);
      } else {
        setGame((prev) => ({
          ...prev,
          ruleBook: {
            pdfHref: data.url,
            pdfFilename: data.filename || `${prev.slug || "game"}-rulebook.pdf`,
          },
        }));
      }
    } catch {
      setUploadError("Network error while uploading file.");
    } finally {
      setBusy(false);
    }
  };

  const validateAndSubmit = (publishImmediately: boolean) => {
    const cleanName = game.name.trim();
    const cleanSlug = slugifyGameSlug(cleanName);
    if (!cleanName) {
      setFormError("Please enter a game name.");
      return;
    }
    if (!cleanSlug) {
      setFormError("Game name must contain letters or numbers.");
      return;
    }
    if (!isFree && !game.feeIsTbd && game.feePkr <= 0) {
      setFormError("Enter an entry fee or toggle Free.");
      return;
    }
    const feePkr = isFree || game.feeIsTbd ? 0 : game.feePkr;
    const teamMode = deriveTeamMode(game.minTeamSize, game.maxTeamSize);
    const normalized: ChapterEvent = {
      ...game,
      id: game.id.trim() || `gamathon-${cleanSlug}`,
      slug: cleanSlug,
      name: cleanName,
      shortName: cleanName,
      feePkr,
      teamMode,
      formatLabel: deriveFormatLabel(game.minTeamSize, game.maxTeamSize),
      eligibilityLabel: deriveEligibilityLabel(game.interUniversity),
      feeNote: deriveFeeNote({
        feeIsTbd: game.feeIsTbd,
        feePkr,
        interUniversity: game.interUniversity,
        teamMode,
      }),
    };
    onSaveGame(normalized, publishImmediately);
  };

  return (
    <div className="space-y-6">
      {/* Top bar — stays put while you scroll the form */}
      <div className="sticky top-14 z-30 -mx-5 flex items-center justify-between gap-3 border-b border-white/10 bg-[#111111]/90 px-5 py-3 backdrop-blur-[7px] md:-mx-8 md:px-8 lg:top-[3px] lg:-mx-10 lg:px-10">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Back to games"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[rgba(241,241,241,0.3)] text-[#F1F1F1] transition-colors hover:bg-[#F1F1F1] hover:text-[#111111]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate font-founders text-[30px] font-semibold uppercase leading-none text-[#F1F1F1] sm:text-[38px]">
              {isNew ? game.name || "New game" : game.name}
            </h1>
            <p className="mt-0.5 truncate font-mono text-[11px] text-[#787878]">
              /gamathon/{game.slug || "slug"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Btn size="sm" tone="ghost" onClick={onCancel} className="hidden sm:inline-flex">
            Cancel
          </Btn>
          <Btn
            size="sm"
            tone="primary"
            busy={saving}
            icon={<Save className="h-3.5 w-3.5" />}
            onClick={() => validateAndSubmit(true)}
          >
            Publish
          </Btn>
        </div>
      </div>

      {(formError || uploadError) && (
        <div
          role="alert"
          className="rounded-xl border border-[#ef4444]/40 bg-[#ef4444]/10 px-4 py-3 text-sm text-[#fca5a5]"
        >
          {formError || uploadError}
        </div>
      )}

      {/* 1. Basics & Cover */}
      <div className={CARD}>
        <h2 className={CARD_TITLE}>Basics</h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className={LABEL}>Name *</label>
            <input
              type="text"
              value={game.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Valorant"
              className={INPUT}
            />
          </div>
          <div>
            <label className={LABEL}>Cash prize</label>
            <input
              type="text"
              value={game.prizePoolOrPerks}
              onChange={(e) => update("prizePoolOrPerks", e.target.value)}
              placeholder="e.g. PKR 5,000 (leave blank if none)"
              className={INPUT}
            />
          </div>
          <div className="md:col-span-2">
            <label className={LABEL}>Subtitle</label>
            <input
              type="text"
              value={game.subtitle}
              onChange={(e) => update("subtitle", e.target.value)}
              placeholder="Short tagline shown under the title (optional)"
              className={INPUT}
            />
          </div>

          {/* Cover Image — upload only */}
          <div className="md:col-span-2">
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label className={EYEBROW}>Cover image</label>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5f5f5f]">
                PNG · JPG · WebP ≤ 5 MB
              </span>
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadAsset(f, "cover");
                e.target.value = "";
              }}
              className="sr-only"
            />
            {game.image ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingCover(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDraggingCover(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingCover(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void uploadAsset(f, "cover");
                }}
                className={cx(
                  "flex flex-col gap-4 rounded-[14px] border bg-[#111111] p-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between",
                  draggingCover ? "border-[#FF6B1A] bg-[#FF6B1A]/10" : "border-white/12"
                )}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-[10px] border border-white/15 bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={game.image}
                      alt={game.name || "Game cover preview"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="text-xs text-[#A3A3A3]">
                    Drop an image or click replace to change cover
                  </p>
                </div>
                <Btn
                  size="sm"
                  busy={uploadingCover}
                  icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => coverInputRef.current?.click()}
                >
                  {uploadingCover ? "Uploading…" : "Replace"}
                </Btn>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingCover(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDraggingCover(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingCover(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void uploadAsset(f, "cover");
                }}
                className={cx(
                  "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed px-5 py-7 text-center transition-colors disabled:pointer-events-none disabled:opacity-60",
                  draggingCover
                    ? "border-[#FF6B1A] bg-[#FF6B1A]/10 text-[#F1F1F1]"
                    : "border-white/20 bg-[#111111] text-[#A3A3A3] hover:border-[#FF6B1A] hover:text-[#F1F1F1]"
                )}
              >
                {uploadingCover ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#FF6B1A]" aria-hidden="true" />
                ) : (
                  <ImageIcon className="h-5 w-5 text-[#FF6B1A]" aria-hidden="true" />
                )}
                <span className="font-neue text-xs font-medium uppercase tracking-wider text-[#F1F1F1]">
                  {uploadingCover ? "Uploading image…" : "Upload cover image"}
                </span>
                <span className="text-xs text-[#787878]">
                  Click to browse or drop a PNG, JPG, or WebP here
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Entry & Players */}
      <div className={CARD}>
        <h2 className={CARD_TITLE}>Entry &amp; players</h2>

        {/* Players per entry */}
        <div className="mt-5">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className={EYEBROW}>Players per entry</span>
            <span className="font-mono text-[11px] text-[#A3A3A3]">
              {deriveFormatLabel(game.minTeamSize, game.maxTeamSize)}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PLAYER_PRESETS.map((preset) => {
              const active = activePreset === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handlePresetClick(preset)}
                  className={cx(
                    "inline-flex h-9 cursor-pointer items-center rounded-full border px-4 font-neue text-xs font-medium uppercase tracking-wider transition-colors duration-200",
                    active
                      ? "border-[#FF6B1A] bg-[#FF6B1A] text-[#111111]"
                      : "border-[rgba(241,241,241,0.2)] bg-[#111111] text-[#D4D4D4] hover:border-[#F1F1F1] hover:text-white"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {customPlayers && (
            <div className="mt-4 grid grid-cols-2 gap-4 sm:max-w-xs">
              <div>
                <label className={LABEL}>Min players</label>
                <select
                  value={game.minTeamSize}
                  onChange={(e) => {
                    const min = Number(e.target.value);
                    applyTeamSizes(min, Math.max(min, game.maxTeamSize));
                  }}
                  className={`${INPUT} font-mono`}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>Max players</label>
                <select
                  value={game.maxTeamSize}
                  onChange={(e) => applyTeamSizes(game.minTeamSize, Number(e.target.value))}
                  className={`${INPUT} font-mono`}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
                    .filter((n) => n >= game.minTeamSize)
                    .map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Toggle Pills */}
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-white/12 bg-[#111111] p-3.5 has-[:checked]:border-[#34d399]/60 has-[:checked]:bg-[#34d399]/10">
            <span className="text-xs font-bold text-white">Free</span>
            <input
              type="checkbox"
              checked={isFree}
              onChange={(e) => handleFreeToggle(e.target.checked)}
              className="h-4 w-4 accent-[#34d399]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-white/12 bg-[#111111] p-3.5 has-[:checked]:border-[#FDB913]/60 has-[:checked]:bg-[#FDB913]/10">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-white">
              <Sparkles className="h-3 w-3 text-[#FDB913]" aria-hidden="true" />
              Sponsored
            </span>
            <input
              type="checkbox"
              checked={Boolean(game.sponsored)}
              onChange={(e) => update("sponsored", e.target.checked)}
              className="h-4 w-4 accent-[#FDB913]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-white/12 bg-[#111111] p-3.5 has-[:checked]:border-[#FF6B1A]/70 has-[:checked]:bg-[#FF6B1A]/10">
            <span className="text-xs font-bold text-white">UET NC only</span>
            <input
              type="checkbox"
              checked={!game.interUniversity}
              onChange={(e) => handleIntraCampusToggle(e.target.checked)}
              className="h-4 w-4 accent-[#FF6B1A]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border border-white/12 bg-[#111111] p-3.5 has-[:checked]:border-white/40 has-[:checked]:bg-white/[0.06]">
            <span className="text-xs font-bold text-white">Closed / TBD</span>
            <input
              type="checkbox"
              checked={Boolean(game.feeIsTbd)}
              onChange={(e) => handleTbdToggle(e.target.checked)}
              className="h-4 w-4 accent-[#FF6B1A]"
            />
          </label>
        </div>

        {/* Sponsor logo — only for sponsored games */}
        {game.sponsored && (
          <div className="mt-5 flex flex-col gap-4 rounded-[14px] border border-[#FDB913]/30 bg-[#111111] p-4 sm:flex-row sm:items-center sm:justify-between">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadAsset(f, "sponsor-logo");
                e.target.value = "";
              }}
              className="sr-only"
            />
            <div className="flex min-w-0 items-center gap-4">
              {/* Dark preview, matching the public site, so white logos stay visible */}
              <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-[10px] border border-white/15 bg-[#160f45] p-2">
                {game.sponsorLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={game.sponsorLogo} alt="Sponsor logo preview" className="h-full w-full object-contain" />
                ) : (
                  <ImageIcon className="h-5 w-5 text-white/40" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-white">Sponsor logo</p>
                <p className="mt-0.5 text-xs text-[#787878]">
                  Light logo on a transparent PNG or WebP works best, up to 5 MB
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Btn
                size="sm"
                busy={uploadingLogo}
                icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => logoInputRef.current?.click()}
              >
                {uploadingLogo ? "Uploading…" : game.sponsorLogo ? "Replace" : "Upload"}
              </Btn>
              {game.sponsorLogo && (
                <IconBtn
                  label="Remove sponsor logo"
                  tone="danger"
                  disabled={uploadingLogo}
                  onClick={() => update("sponsorLogo", undefined)}
                  className="h-8 w-8"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </IconBtn>
              )}
            </div>
          </div>
        )}

        {/* Fee input — only when paid and open */}
        {!isFree && !game.feeIsTbd && (
          <div className="mt-5 sm:max-w-xs">
            <label className={LABEL}>Entry fee (PKR)</label>
            <input
              type="number"
              min={50}
              step={50}
              value={feeText}
              onChange={(e) => {
                setFormError(null);
                setFeeText(e.target.value);
                const feePkr = Math.max(0, Math.round(Number(e.target.value) || 0));
                setGame((prev) => ({
                  ...prev,
                  feePkr,
                  feeNote: deriveFeeNote({
                    feeIsTbd: prev.feeIsTbd,
                    feePkr,
                    interUniversity: prev.interUniversity,
                    teamMode: prev.teamMode,
                  }),
                }));
              }}
              className={`${INPUT} font-mono`}
            />
          </div>
        )}

        {/* In-game tag requirement */}
        <div className="mt-5 rounded-[14px] border border-white/12 bg-[#111111] p-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={Boolean(game.requiresGameTag)}
              onChange={(e) => update("requiresGameTag", e.target.checked)}
              className="h-4 w-4 accent-[#FF6B1A]"
            />
            <span className="text-xs font-bold text-white">
              Ask for in-game name / UID
            </span>
          </label>
          {game.requiresGameTag && (
            <div className="mt-3.5 space-y-3">
              <div>
                <label className={LABEL}>Prompt label</label>
                <input
                  type="text"
                  value={game.gameTagLabel ?? ""}
                  onChange={(e) => update("gameTagLabel", e.target.value)}
                  placeholder="e.g. Character UID or In-Game Tag"
                  className={INPUT}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={Boolean(game.gameTagOptional)}
                  onChange={(e) => update("gameTagOptional", e.target.checked)}
                  className="h-4 w-4 accent-[#FF6B1A]"
                />
                <span className="text-xs text-[#D4D4D4]">
                  Optional (players can leave this field blank)
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={Boolean(game.gameTagNumericOnly)}
                  onChange={(e) => update("gameTagNumericOnly", e.target.checked)}
                  className="h-4 w-4 accent-[#FF6B1A]"
                />
                <span className="text-xs text-[#D4D4D4]">
                  Numeric UID only (8–12 digits, enforced for captain &amp; teammates)
                </span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* 3. Rule Book PDF */}
      <div className={CARD}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={CARD_TITLE}>Rule book</h2>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#5f5f5f]">
            PDF · up to 15 MB
          </span>
        </div>

        <input
          ref={pdfInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void uploadAsset(f, "rulebook");
            e.target.value = "";
          }}
          className="sr-only"
        />

        {game.ruleBook?.pdfHref ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingPdf(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDraggingPdf(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingPdf(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void uploadAsset(f, "rulebook");
            }}
            className={cx(
              "mt-5 flex flex-col gap-4 rounded-[14px] border bg-[#111111] p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
              draggingPdf ? "border-[#FF6B1A] bg-[#FF6B1A]/10" : "border-white/12"
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[#FF6B1A]/35 bg-[#FF6B1A]/12 text-[#FF6B1A]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p
                  className="truncate font-mono text-xs font-semibold text-[#F1F1F1]"
                  title={game.ruleBook.pdfFilename}
                >
                  {game.ruleBook.pdfFilename}
                </p>
                <p className="mt-0.5 text-xs text-[#787878]">
                  Uploaded rulebook PDF
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <LinkBtn
                href={game.ruleBook.pdfHref}
                size="sm"
                icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Preview
              </LinkBtn>
              <Btn
                size="sm"
                tone="primary"
                busy={uploadingPdf}
                icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => pdfInputRef.current?.click()}
              >
                {uploadingPdf ? "Uploading…" : "Replace"}
              </Btn>
              <IconBtn
                label="Remove rulebook"
                tone="danger"
                disabled={uploadingPdf}
                onClick={() => update("ruleBook", undefined)}
                className="h-8 w-8"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </IconBtn>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={uploadingPdf}
            onClick={() => pdfInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingPdf(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDraggingPdf(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingPdf(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void uploadAsset(f, "rulebook");
            }}
            className={cx(
              "mt-5 flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed px-5 py-8 text-center transition-colors disabled:pointer-events-none disabled:opacity-60",
              draggingPdf
                ? "border-[#FF6B1A] bg-[#FF6B1A]/10 text-[#F1F1F1]"
                : "border-white/20 bg-[#111111] text-[#A3A3A3] hover:border-[#FF6B1A] hover:text-[#F1F1F1]"
            )}
          >
            {uploadingPdf ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#FF6B1A]" aria-hidden="true" />
            ) : (
              <Upload className="h-5 w-5 text-[#FF6B1A]" aria-hidden="true" />
            )}
            <span className="font-neue text-xs font-medium uppercase tracking-wider text-[#F1F1F1]">
              {uploadingPdf ? "Uploading PDF…" : "Upload rulebook PDF"}
            </span>
            <span className="text-xs text-[#787878]">
              Click to browse or drop a PDF file here
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
