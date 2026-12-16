"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  ChapterEvent,
  GamathonEventInfo,
  PaymentTreasuryConfig,
} from "@/data/events";
import {
  createBlankGameTemplate,
  deriveDeadlineLabels,
  deriveEventDateLabels,
  deriveShortVenue,
  parseDeadlineLabelToIso,
  type GamathonConfig,
} from "@/lib/gamathon-config-types";
import { formatPkr } from "@/lib/utils";
import { GamathonGameEditor } from "./gamathon-game-editor";
import { tally, type AdminRegistration } from "./admin-types";
import {
  Badge,
  Btn,
  CountPill,
  EYEBROW,
  Field,
  INPUT,
  IconBtn,
  LinkBtn,
  PageHeader,
  SURFACE,
  Segmented,
  Toggle,
  cx,
} from "./admin-ui";

type Tab = "games" | "event" | "payment" | "stalls";

const ALLOWED_QR_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

interface GamathonManagerProps {
  config: GamathonConfig;
  storageBackend: string | null;
  accessToken: string;
  registrations: AdminRegistration[];
  onConfigSaved: (nextConfig: GamathonConfig, backend: string) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
  onOpenRegistrations: (gameId: string) => void;
  onOpenCashDesk?: () => void;
}

export function GamathonManager({
  config,
  storageBackend,
  accessToken,
  registrations,
  onConfigSaved,
  onNotify,
  onOpenRegistrations,
  onOpenCashDesk,
}: GamathonManagerProps) {
  const [draft, setDraft] = useState<GamathonConfig>(config);
  const [tab, setTab] = useState<Tab>("games");
  const [editingIndex, setEditingIndex] = useState<number | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [draggingQr, setDraggingQr] = useState(false);
  const qrInputRef = useRef<HTMLInputElement | null>(null);

  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(config), [draft, config]);

  // Don't lose unpublished edits on refresh / tab close.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const regCounts = useMemo(() => {
    const map = new Map<string, ReturnType<typeof tally>>();
    for (const g of draft.tournaments) {
      map.set(g.id, tally(registrations.filter((r) => r.eventId === g.id)));
    }
    return map;
  }, [draft.tournaments, registrations]);

  const updateInfo = <K extends keyof GamathonEventInfo>(key: K, value: GamathonEventInfo[K]) =>
    setDraft((prev) => ({ ...prev, eventInfo: { ...prev.eventInfo, [key]: value } }));

  const updatePayment = <K extends keyof PaymentTreasuryConfig>(
    key: K,
    value: PaymentTreasuryConfig[K]
  ) =>
    setDraft((prev) => ({
      ...prev,
      payment: { ...prev.payment, [key]: value },
    }));

  const uploadPaymentQr = async (file: File) => {
    if (!ALLOWED_QR_TYPES.has(file.type)) {
      onNotify("error", "Payment QR must be PNG, JPG, or WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onNotify("error", "Payment QR exceeds 5 MB limit.");
      return;
    }
    setUploadingQr(true);
    try {
      const fd = new FormData();
      fd.set("kind", "payment-qr");
      fd.set("file", file);
      const res = await fetch("/api/admin/gamathon/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data.error || "Could not upload QR image.");
        return;
      }
      updatePayment("qrImagePath", data.url);
    } catch {
      onNotify("error", "Network error while uploading QR image.");
    } finally {
      setUploadingQr(false);
    }
  };

  const handleEventDateChange = (value: string) => {
    const nextIso = fromLocalInput(value, draft.eventInfo.targetIso);
    const labels = deriveEventDateLabels(nextIso);
    setDraft((prev) => ({
      ...prev,
      eventInfo: {
        ...prev.eventInfo,
        targetIso: nextIso,
        ...(labels
          ? { dateLabel: labels.dateLabel, shortDateLabel: labels.shortDateLabel }
          : {}),
      },
      tournaments: labels
        ? prev.tournaments.map((g) => ({ ...g, dateLabel: labels.gameDateLabel }))
        : prev.tournaments,
    }));
  };

  const handleDeadlineChange = (value: string) => {
    const labels = deriveDeadlineLabels(value);
    if (!labels) return;
    setDraft((prev) => ({
      ...prev,
      eventInfo: {
        ...prev.eventInfo,
        ...labels,
      },
    }));
  };

  const handleVenueChange = (value: string) => {
    setDraft((prev) => ({
      ...prev,
      eventInfo: {
        ...prev.eventInfo,
        venue: value,
        shortVenue: deriveShortVenue(value),
      },
      tournaments: prev.tournaments.map((g) => ({ ...g, venue: value })),
    }));
  };

  const updateGame = (index: number, patch: Partial<ChapterEvent>) =>
    setDraft((prev) => ({
      ...prev,
      tournaments: prev.tournaments.map((g, i) => (i === index ? { ...g, ...patch } : g)),
    }));

  const persistConfig = async (nextConfig: GamathonConfig, successMsg = "Published — live now.") => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/gamathon", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ config: nextConfig }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify("error", data.error || "Could not publish Gamathon settings.");
        return false;
      }
      setDraft(data.config);
      onConfigSaved(data.config, data.storageBackend ?? storageBackend ?? "supabase");
      onNotify("ok", successMsg);
      return true;
    } catch {
      onNotify("error", "Network error while publishing.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGame = async (updatedGame: ChapterEvent) => {
    const next = [...draft.tournaments];
    const clash = next.some(
      (g, idx) => g.slug === updatedGame.slug && (editingIndex === "new" || idx !== editingIndex)
    );
    if (clash) {
      onNotify("error", `Slug "/${updatedGame.slug}" is already used by another game.`);
      return;
    }
    if (editingIndex === "new") next.push(updatedGame);
    else if (typeof editingIndex === "number") next[editingIndex] = updatedGame;

    const nextConfig: GamathonConfig = { ...draft, tournaments: next };
    setDraft(nextConfig);
    const ok = await persistConfig(
      nextConfig,
      editingIndex === "new" ? `${updatedGame.shortName} added — live now.` : `${updatedGame.shortName} saved — live now.`
    );
    if (ok) setEditingIndex(null);
  };

  const moveGame = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.tournaments.length) return;
    const next = [...draft.tournaments];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setDraft((prev) => ({ ...prev, tournaments: next }));
  };

  const deleteGame = (index: number) => {
    if (draft.tournaments.length <= 1) {
      onNotify("error", "Keep at least one game.");
      return;
    }
    const target = draft.tournaments[index];
    if (!window.confirm(`Remove ${target.name}? Existing registrations are kept.`)) return;
    setDraft((prev) => ({ ...prev, tournaments: prev.tournaments.filter((_, i) => i !== index) }));
  };

  /* ----------------------------- Game editor mode ---------------------------- */
  if (editingIndex !== null) {
    const initialGame =
      editingIndex === "new"
        ? createBlankGameTemplate(draft.eventInfo, draft.tournaments.length)
        : draft.tournaments[editingIndex];
    return (
      <div className="pb-28">
        <GamathonGameEditor
          key={editingIndex === "new" ? "new" : initialGame.id}
          initialGame={initialGame}
          isNew={editingIndex === "new"}
          accessToken={accessToken}
          saving={saving}
          onCancel={() => setEditingIndex(null)}
          onSaveGame={(g) => void handleSaveGame(g)}
        />
      </div>
    );
  }

  const info = draft.eventInfo;
  const payment = draft.payment;

  return (
    <div className="pb-36">
      <PageHeader
        title="Gamathon"
        meta={`${info.shortDateLabel} · ${info.shortVenue}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {onOpenCashDesk && (
              <Btn size="sm" tone="primary" icon={<Banknote className="h-3.5 w-3.5" />} onClick={onOpenCashDesk}>
                Cash desk
              </Btn>
            )}
            <LinkBtn href="/gamathon/vs" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />}>
              Match intro
            </LinkBtn>
            <LinkBtn href="/gamathon" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>
              Live page
            </LinkBtn>
          </div>
        }
      />

      <div className="mb-5">
        <Segmented<Tab>
          label="Gamathon settings"
          value={tab}
          onChange={setTab}
          options={[
            { value: "games", label: "Games", count: draft.tournaments.length },
            { value: "event", label: "Date & venue" },
            { value: "payment", label: "Payment" },
            { value: "stalls", label: "Stalls" },
          ]}
        />
      </div>

      {/* ------------------------------- Games ------------------------------- */}
      {tab === "games" && (
        <div className="space-y-2.5">
          {draft.tournaments.map((game, idx) => {
            const t = regCounts.get(game.id);
            const open = !game.feeIsTbd;
            return (
              <article
                key={game.id}
                className={cx(SURFACE, "flex flex-col gap-4 p-3 sm:flex-row sm:items-center sm:gap-5 sm:pr-4")}
              >
                <button
                  type="button"
                  onClick={() => setEditingIndex(idx)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-4 text-left"
                >
                  <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-[12px] bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={game.image} alt="" className={cx("h-full w-full object-cover", !open && "opacity-40 grayscale")} />
                    <span className="absolute inset-x-0 bottom-0 h-1" style={{ backgroundColor: game.accentHex }} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-founders text-[28px] font-semibold uppercase leading-none text-[#F1F1F1]">
                        {game.shortName}
                      </span>
                      {game.sponsored && <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FDB913]" aria-label="Sponsored" />}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge color={game.feePkr === 0 && open ? "#34d399" : "#D4D4D4"}>
                        {!open ? "TBD" : game.feePkr === 0 ? "Free" : formatPkr(game.feePkr)}
                      </Badge>
                      {game.prizePoolOrPerks && <Badge color="#FF8A47">{game.prizePoolOrPerks}</Badge>}
                      {!game.interUniversity && <Badge color="#FF2E88">UET NC only</Badge>}
                      {!game.ruleBook?.pdfHref && <Badge color="#787878">No rule book</Badge>}
                    </span>
                  </span>
                </button>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenRegistrations(game.id)}
                    className="group flex cursor-pointer items-center gap-2 rounded-full px-2 py-1 hover:bg-white/[0.05]"
                    title="Open registrations"
                  >
                    <span className="font-founders text-[30px] font-semibold leading-none text-[#F1F1F1] tabular-data">{t?.total ?? 0}</span>
                    <span className="font-mono text-[10px] uppercase leading-tight tracking-[0.12em] text-[#787878] group-hover:text-[#F1F1F1]">
                      regs
                    </span>
                    <CountPill value={t?.pending ?? 0} />
                  </button>

                  <div className="w-[104px]">
                    <Toggle compact checked={open} onChange={(v) => updateGame(idx, { feeIsTbd: !v })} label={open ? "Open" : "Closed"} accent="#34d399" />
                  </div>

                  <div className="flex items-center gap-1">
                    <IconBtn label="Move up" tone="ghost" disabled={idx === 0} onClick={() => moveGame(idx, -1)} className="h-8 w-8">
                      <ArrowUp className="h-3.5 w-3.5" />
                    </IconBtn>
                    <IconBtn label="Move down" tone="ghost" disabled={idx === draft.tournaments.length - 1} onClick={() => moveGame(idx, 1)} className="h-8 w-8">
                      <ArrowDown className="h-3.5 w-3.5" />
                    </IconBtn>
                    <IconBtn label={`Edit ${game.shortName}`} onClick={() => setEditingIndex(idx)} className="h-8 w-8">
                      <Pencil className="h-3.5 w-3.5" />
                    </IconBtn>
                    <IconBtn label={`Delete ${game.shortName}`} tone="danger" onClick={() => deleteGame(idx)} className="h-8 w-8">
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconBtn>
                  </div>
                </div>
              </article>
            );
          })}

          <button
            type="button"
            onClick={() => setEditingIndex("new")}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[18px] border border-dashed border-white/20 py-5 font-neue text-xs font-medium uppercase tracking-wider text-[#A3A3A3] transition-colors hover:border-[#FF6B1A] hover:text-[#FF6B1A]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add game
          </button>
        </div>
      )}

      {/* ---------------------------- Date & venue --------------------------- */}
      {tab === "event" && (
        <div className={cx(SURFACE, "grid grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-2")}>
          <Field label="Event date & time" hint={info.dateLabel}>
            <input
              type="datetime-local"
              className={cx(INPUT, "font-mono [color-scheme:dark]")}
              value={toLocalInput(info.targetIso)}
              onChange={(e) => handleEventDateChange(e.target.value)}
            />
          </Field>
          <Field label="Registration deadline" hint={info.registrationDeadlineLabel}>
            <input
              type="date"
              className={cx(INPUT, "font-mono [color-scheme:dark]")}
              value={
                info.registrationDeadlineIso ||
                parseDeadlineLabelToIso(info.registrationDeadlineLabel) ||
                ""
              }
              onChange={(e) => handleDeadlineChange(e.target.value)}
            />
          </Field>
          <Field label="Venue">
            <input
              className={INPUT}
              value={info.venue}
              onChange={(e) => handleVenueChange(e.target.value)}
              placeholder="Dept. of Computer Science · UET New Campus"
            />
          </Field>
          <Field label="WhatsApp group">
            <input
              type="url"
              className={cx(INPUT, "font-mono text-xs")}
              value={info.whatsappGroupUrl}
              onChange={(e) => updateInfo("whatsappGroupUrl", e.target.value)}
              placeholder="https://chat.whatsapp.com/…"
            />
          </Field>
        </div>
      )}

      {/* ------------------------------ Payment ------------------------------ */}
      {tab === "payment" && (
        <div className={cx(SURFACE, "space-y-6 p-5 sm:p-6")}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <Field label="Provider">
              <input
                className={INPUT}
                value={payment.providerName}
                onChange={(e) => updatePayment("providerName", e.target.value)}
                placeholder="e.g. NayaPay"
              />
            </Field>
            <Field label="Account title">
              <input
                className={INPUT}
                value={payment.accountTitle}
                onChange={(e) => updatePayment("accountTitle", e.target.value)}
                placeholder="Account holder name"
              />
            </Field>
            <Field label="Account number">
              <input
                className={cx(INPUT, "font-mono")}
                value={payment.accountNumber}
                onChange={(e) => updatePayment("accountNumber", e.target.value)}
                placeholder="+92 3xx xxxxxxx"
              />
            </Field>
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className={EYEBROW}>Payment QR image</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5f5f5f]">
                PNG · JPG · WebP ≤ 5 MB
              </span>
            </div>
            <input
              ref={qrInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadPaymentQr(f);
                e.target.value = "";
              }}
              className="sr-only"
            />
            {payment.qrImagePath ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingQr(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDraggingQr(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingQr(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void uploadPaymentQr(f);
                }}
                className={cx(
                  "flex flex-col gap-4 rounded-[14px] border bg-[#111111] p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
                  draggingQr ? "border-[#FF6B1A] bg-[#FF6B1A]/10" : "border-white/12"
                )}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-[12px] border border-white/15 bg-white p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={payment.qrImagePath}
                      alt="Payment QR preview"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <p className="text-xs text-[#A3A3A3]">
                    Shown on all paid registration forms. Drop a new QR or click replace.
                  </p>
                </div>
                <Btn
                  size="sm"
                  busy={uploadingQr}
                  icon={<Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => qrInputRef.current?.click()}
                >
                  {uploadingQr ? "Uploading…" : "Replace"}
                </Btn>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploadingQr}
                onClick={() => qrInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDraggingQr(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDraggingQr(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDraggingQr(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void uploadPaymentQr(f);
                }}
                className={cx(
                  "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed px-5 py-8 text-center transition-colors disabled:pointer-events-none disabled:opacity-60",
                  draggingQr
                    ? "border-[#FF6B1A] bg-[#FF6B1A]/10 text-[#F1F1F1]"
                    : "border-white/20 bg-[#111111] text-[#A3A3A3] hover:border-[#FF6B1A] hover:text-[#F1F1F1]"
                )}
              >
                {uploadingQr ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#FF6B1A]" aria-hidden="true" />
                ) : (
                  <QrCode className="h-5 w-5 text-[#FF6B1A]" aria-hidden="true" />
                )}
                <span className="font-neue text-xs font-medium uppercase tracking-wider text-[#F1F1F1]">
                  {uploadingQr ? "Uploading QR…" : "Upload payment QR"}
                </span>
                <span className="text-xs text-[#787878]">
                  Click to browse or drop a PNG, JPG, or WebP here
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------- Stalls ------------------------------ */}
      {tab === "stalls" && (
        <div className={cx(SURFACE, "space-y-5 p-5 sm:p-6")}>
          <Toggle
            checked={info.stallsAllowed}
            onChange={(v) => updateInfo("stallsAllowed", v)}
            label="Show stalls banner"
            hint={info.stallsAllowed ? "Visible on the Gamathon page" : "Hidden"}
            accent="#34d399"
          />
          {info.stallsAllowed && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <Field label="Booking contact">
                <input className={cx(INPUT, "font-mono")} value={info.stallsContactPhone} onChange={(e) => updateInfo("stallsContactPhone", e.target.value)} placeholder="+92 3xx xxxxxxx" />
              </Field>
              <Field label="Headline">
                <input className={INPUT} value={info.stallsHeadline} onChange={(e) => updateInfo("stallsHeadline", e.target.value)} />
              </Field>
              <Field label="Description" className="md:col-span-2">
                <textarea rows={3} className={INPUT} value={info.stallsDescription} onChange={(e) => updateInfo("stallsDescription", e.target.value)} />
              </Field>
            </div>
          )}
        </div>
      )}

      {/* Sticky publish bar */}
      {isDirty && (
        <div className="fixed inset-x-0 bottom-[76px] z-40 px-4 lg:bottom-5 lg:left-[248px] lg:px-10">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-full border border-white/15 bg-[#1b0e2a]/95 py-2 pl-5 pr-2 shadow-2xl backdrop-blur-[7px]">
            <span className="flex items-center gap-2 text-sm text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF6B1A]" aria-hidden="true" />
              Unpublished changes
            </span>
            <span className="flex gap-2">
              <Btn size="sm" tone="ghost" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => setDraft(config)}>
                <span className="hidden sm:inline">Discard</span>
              </Btn>
              <Btn size="sm" tone="primary" busy={saving} icon={<Save className="h-3.5 w-3.5" />} onClick={() => void persistConfig(draft)}>
                Publish
              </Btn>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/** "2026-12-22T09:00:00+05:00" → "2026-12-22T09:00" (keeps the wall-clock time as written). */
function toLocalInput(iso: string): string {
  const m = iso.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  return m ? m[1] : "";
}

/** Writes the picked wall-clock time back with the original offset (defaults to PKT). */
function fromLocalInput(value: string, previous: string): string {
  if (!value) return previous;
  const offset = previous.match(/([+-]\d{2}:\d{2}|Z)$/)?.[1] ?? "+05:00";
  return `${value}:00${offset}`;
}
