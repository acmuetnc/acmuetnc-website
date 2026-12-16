"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileImage,
  Gamepad2,
  Loader2,
  Lock,
  MessageCircle,
  Printer,
  QrCode,
  ShieldCheck,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AcmLogo } from "@/components/acm-logo";
import { OchiButton } from "@/components/ochi/rounded-button";
import { UET_NEW_CAMPUS_LABEL } from "@/data/contact";
import type {
  ChapterEvent,
  GamathonEventInfo,
  PaymentTreasuryConfig,
} from "@/data/events";
import {
  emptyGamathonEventInfo,
  emptyPaymentConfig,
} from "@/lib/gamathon-config-types";
import {
  useEventRegistration,
  type IssuedPass,
} from "@/lib/use-event-registration";
import { GamathonTitle } from "./gamathon-title";
import { downloadPassImage, printPassImage } from "@/lib/pass-image";
import { formatPkr } from "@/lib/utils";

/**
 * Gamathon 4.0 registration form.
 *
 * Reads like the Contact page ("Hi! My name is ___ from ___") — big sentence
 * labels over underline inputs, hairline-divided sections, orb buttons — but
 * is painted in the Gamathon arena palette: indigo surface, pink focus + CTA,
 * peach highlights and Climate Crisis section titles.
 */

const SENTENCE =
  "text-[22px] leading-7 sm:text-[26px] sm:leading-8 lg:text-[30px] lg:leading-9 font-semibold tracking-[-0.02em] text-white";

const UNDERLINE =
  "w-full min-w-0 bg-transparent border-b border-white/30 py-2 text-base sm:text-lg text-white placeholder:text-white/40 outline-none transition-colors focus:border-[#FF2E88] focus:shadow-[0_1px_0_0_#FF2E88]";

const LEGEND = "text-sm font-semibold text-[#ffc2a9]";

function sanitizeNumericUidInput(raw: string): string {
  const match = raw.match(/\d{8,12}/);
  if (match && /[^\d\s]/.test(raw)) return match[0];
  return raw.replace(/\D/g, "").slice(0, 12);
}

function SentenceField({
  id,
  lead,
  tail,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  required = false,
  mono = false,
  autoComplete,
  className = "",
}: {
  id: string;
  lead: ReactNode;
  tail?: ReactNode;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: "text" | "email" | "tel";
  inputMode?: "text" | "numeric" | "email" | "tel";
  required?: boolean;
  mono?: boolean;
  autoComplete?: string;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-end gap-x-3 gap-y-1 ${className}`}>
      <label htmlFor={id} className={SENTENCE}>
        {lead}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        required={required}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${UNDERLINE} flex-1 basis-[200px] text-left sm:text-center ${mono ? "font-mono" : ""
          }`}
      />
      {tail ? (
        <span className={`${SENTENCE} hidden shrink-0 lg:inline`}>{tail}</span>
      ) : null}
    </div>
  );
}

function SectionHead({
  step,
  title,
  aside,
}: {
  step: string;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-white/20 pb-4">
      <div className="flex min-w-0 items-baseline gap-3">
        <span className="gamathon-climate text-3xl leading-none text-[#ff2e88] tabular-data sm:text-4xl">
          {step}
        </span>
        <h3 className="gamathon-climate min-w-0 text-xl uppercase leading-none text-white sm:text-2xl">
          {title}
        </h3>
      </div>
      {aside ? <div className="shrink-0 whitespace-nowrap">{aside}</div> : null}
    </div>
  );
}

interface GamathonRegistrationFormProps {
  event: ChapterEvent;
  eventInfo?: GamathonEventInfo;
  payment?: PaymentTreasuryConfig;
  showPassPreview?: boolean;
  onSuccess?: (pass: IssuedPass) => void;
}

export function GamathonRegistrationForm({
  event,
  eventInfo = emptyGamathonEventInfo(),
  payment = emptyPaymentConfig(),
  showPassPreview = true,
  onSuccess,
}: GamathonRegistrationFormProps) {
  const {
    uid,
    fileInputRef,
    selectedTrackId,
    setSelectedTrackId,
    fullName,
    setFullName,
    email,
    setEmail,
    phone,
    setPhone,
    university,
    setUniversity,
    rollNumber,
    setRollNumber,
    teamName,
    setTeamName,
    teammates,
    setTeammate,
    gameTag,
    setGameTag,
    paymentTid,
    setPaymentTid,
    paymentSender,
    setPaymentSender,
    proofFile,
    proofPreviewUrl,
    isDragging,
    setIsDragging,
    handleFileSelect,
    handleDrop,
    copiedNumber,
    copyPaymentNumber,
    isUetNewCampusOnly,
    campusEligibilityConfirmed,
    setCampusEligibilityConfirmed,
    // coupon
    couponInput,
    setCouponInput,
    appliedCoupon,
    couponBusy,
    couponError,
    applyCoupon,
    removeCoupon,
    // derived pricing
    activeTrack,
    baseFeePkr,
    discountPkr,
    effectiveFeePkr,
    isTbd,
    isFree,
    submitting,
    errorMsg,
    issuedPass,
    handleSubmit,
    resetForAnother,
  } = useEventRegistration(event, onSuccess, payment);

  const feeText = isTbd ? "TBD" : isFree ? "FREE" : formatPkr(effectiveFeePkr);
  const registrationClosed = isTbd;

  // --- ISSUED PASS CONFIRMATION -------------------------------------------
  if (issuedPass) {
    const passImage = {
      pass: issuedPass,
      eventImage: event.image,
      theme: "arena" as const,
      isTbd,
      eventInfo,
    };
    return (
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--free-border)] bg-[var(--free-bg)] px-3.5 py-1 text-xs font-semibold text-[var(--free-ink)]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {issuedPass.paymentStatus === "FREE_CONFIRMED"
                ? "Slot Confirmed"
                : "Registration & Payment Proof Logged"}
            </span>
          </div>

          <GamathonTitle
            as="h3"
            text="Pass Issued"
            className="gamathon-climate mt-5 pb-2 text-4xl uppercase leading-[1.15] sm:text-5xl"
          />
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-white/80 sm:text-base">
            {issuedPass.paymentStatus === "FREE_CONFIRMED"
              ? "Your slot is confirmed. Keep your pass serial below, unlock your Verified Photo Frame, and post it on LinkedIn or public Instagram — the most-liked post gets free games all day!"
              : "Your NayaPay TID and receipt screenshot have been queued for chapter treasury verification. Once verified, unlock your Gamathon 4.0 photo frame — the most-liked LinkedIn or public Instagram post gets free games all day!"}
          </p>

          {/* Official WhatsApp Group Join Banner */}
          {eventInfo.whatsappGroupUrl && (
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#34d399]">
                  Official Participants Group
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/85">
                  Join the WhatsApp group for match schedules, room IDs &amp;
                  bracket announcements.
                </p>
              </div>
              <a
                href={eventInfo.whatsappGroupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-xs font-extrabold text-[#081c10] transition-opacity hover:opacity-90"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Join WhatsApp</span>
              </a>
            </div>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <OchiButton
              onClick={() => void printPassImage(passImage)}
              title="Print Pass"
              variant="arena"
              size="sm"
              icon={<Printer size={14} aria-hidden="true" />}
            />
            <OchiButton
              onClick={() => void downloadPassImage(passImage)}
              title="Download Image"
              variant="arena-outline"
              size="sm"
              icon={<Download size={14} aria-hidden="true" />}
            />
            <OchiButton
              href={`/gamathon/status?code=${encodeURIComponent(issuedPass.passCode)}`}
              title={
                issuedPass.paymentStatus === "FREE_CONFIRMED"
                  ? "Get Photo Frame"
                  : "Check Pass Status"
              }
              variant="arena-outline"
              size="sm"
            />
            <OchiButton
              onClick={resetForAnother}
              title="Register Another"
              variant="arena-outline"
              size="sm"
            />
          </div>
        </div>

        {/* Perforated issued ticket */}
        <div className="w-full overflow-hidden rounded-[20px] bg-[#2b1d7a]">
          <div className="relative h-36 w-full overflow-hidden bg-black">
            <Image
              src={event.image}
              alt={event.name}
              fill
              sizes="360px"
              className="object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent"
            />
            <div className="absolute left-4 right-4 top-3.5 flex items-center justify-between">
              <AcmLogo variant="color-light-text" className="h-7 w-auto" />
              <span className="rounded-full border border-[#34d399]/50 bg-[#34d399]/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#34d399] tabular-data">
                ISSUED
              </span>
            </div>
            <div className="absolute bottom-3 left-4 right-4">
              <p className="gamathon-climate text-xl uppercase leading-tight text-white">
                {issuedPass.eventName}
              </p>
            </div>
          </div>

          <div className="space-y-3 p-5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-xs text-white/55">
                  Participant
                </span>
                <span className="mt-0.5 block truncate font-bold text-white">
                  {issuedPass.fullName}
                </span>
              </div>
              <div>
                <span className="block text-xs text-white/55">
                  University
                </span>
                <span className="mt-0.5 block truncate font-bold text-white">
                  {issuedPass.university}
                </span>
              </div>
            </div>
            {issuedPass.teamName && (
              <div>
                <span className="block text-xs text-white/55">
                  Squad / Team
                </span>
                <span className="mt-0.5 block font-bold text-white">
                  {issuedPass.teamName}
                </span>
              </div>
            )}
            {issuedPass.paymentTid && (
              <div className="flex items-center justify-between font-mono text-[11px] tabular-data">
                <span className="text-white/60">Payment TID</span>
                <span className="text-white">{issuedPass.paymentTid}</span>
              </div>
            )}
          </div>

          <div className="relative flex items-center px-5">
            <span
              aria-hidden="true"
              className="-ml-8 h-5 w-5 shrink-0 rounded-full bg-[#160f45]"
            />
            <div className="mx-2 flex-1 border-t border-dashed border-white/25" />
            <span
              aria-hidden="true"
              className="-mr-8 h-5 w-5 shrink-0 rounded-full bg-[#160f45]"
            />
          </div>

          <div className="flex items-center justify-between px-5 py-4 font-mono tabular-data">
            <div>
              <span className="block text-xs text-white/50">
                Pass Serial
              </span>
              <span className="text-base font-bold text-[#FF2E88]">
                {issuedPass.passCode}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-xs text-white/50">
                Entry Fee
              </span>
              <span className="text-sm font-bold text-white">
                {isTbd
                  ? "TBD"
                  : issuedPass.feePkr === 0
                    ? "FREE"
                    : formatPkr(issuedPass.feePkr)}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Plain constants (no render-time mutation) so numbering is stable under the
  // React Compiler: solo events are 01 + 02, team events are 01 + 02 + 03.
  const isTeamEvent = event.teamMode !== "solo";
  const numericUidOnly = Boolean(
    event.requiresGameTag && event.gameTagNumericOnly
  );
  const tagLabel = event.gameTagLabel || "In-Game ID";
  const playerStep = "1";
  const rosterStep = isTeamEvent ? "2" : null;
  const paymentStep = isTeamEvent ? "3" : "2";

  return (
    <div
      className={
        showPassPreview
          ? "grid grid-cols-1 gap-12 xl:grid-cols-[minmax(0,1fr)_340px]"
          : "block"
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        <fieldset
          disabled={registrationClosed}
          className="space-y-12 border-0 p-0 m-0 min-w-0 disabled:opacity-50"
        >
          {registrationClosed && (
            <div className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-white/70">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-white/55" aria-hidden="true" />
              <span>
                Registration for <strong className="text-white/85">{event.shortName}</strong> isn&apos;t open yet. Bracket details and entry fee will be announced soon.
              </span>
            </div>
          )}
          {/* Optional track selection — pills, like the Contact desk selector */}
          {event.tracks && event.tracks.length > 0 && (
            <fieldset className="space-y-3">
              <legend className={`${LEGEND} mb-3`}>Select Track</legend>
              <div className="flex flex-wrap gap-2">
                {event.tracks.map((track) => {
                  const selected = track.id === selectedTrackId;
                  return (
                    <label
                      key={track.id}
                      className={`inline-flex cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-bold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#FFD6B8] ${selected
                        ? "border-[#FF2E88] bg-[#FF2E88] text-white"
                        : "border-white/30 text-white/80 hover:border-white hover:text-white"
                        }`}
                    >
                      <input
                        type="radio"
                        name={`${uid}-track`}
                        value={track.id}
                        checked={selected}
                        onChange={() => setSelectedTrackId(track.id)}
                        className="sr-only"
                      />
                      <span>{track.label}</span>
                      <span className="font-mono text-[11px] tabular-data opacity-90">
                        {track.feePkr === 0 ? "FREE" : formatPkr(track.feePkr)}
                      </span>
                    </label>
                  );
                })}
              </div>
              {activeTrack?.note && (
                <p className="text-xs text-[#d4cdf4]">{activeTrack.note}</p>
              )}
            </fieldset>
          )}

          {/* 01 — PLAYER / CAPTAIN */}
          <div className="space-y-7">
            <SectionHead
              step={playerStep}
              title={
                event.teamMode === "solo" ? "Player Details" : "Captain / IGL Details"
              }
              aside={
                <span className="hidden text-xs text-[#FFD6B8] sm:inline">
                  {event.interUniversity
                    ? "All Universities Open"
                    : "UET New Campus Only"}
                </span>
              }
            />

            <div className="flex flex-col gap-7 md:flex-row md:gap-8">
              <SentenceField
                className="md:w-1/2"
                id={`${uid}-name`}
                lead="Hi! My name is"
                placeholder="Enter your name*"
                autoComplete="name"
                required
                value={fullName}
                onChange={setFullName}
              />
              {isUetNewCampusOnly ? (
                <div className="flex flex-wrap items-end gap-x-3 gap-y-1 md:w-1/2">
                  <span className={SENTENCE}>from</span>
                  <div
                    className="flex flex-1 basis-[200px] items-center justify-between gap-2 border-b border-[#FF2E88]/60 py-2 text-base font-semibold text-[#FFD6B8] sm:text-lg"
                    title={UET_NEW_CAMPUS_LABEL}
                  >
                    <span className="truncate">UET New Campus (KSK)</span>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/[0.06] px-2 py-0.5 text-xs font-bold text-white/75">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      Only
                    </span>
                  </div>
                </div>
              ) : (
                <SentenceField
                  className="md:w-1/2"
                  id={`${uid}-uni`}
                  lead="from"
                  placeholder="University / campus*"
                  autoComplete="organization"
                  required
                  value={university}
                  onChange={setUniversity}
                />
              )}
            </div>

            <SentenceField
              id={`${uid}-email`}
              lead="You can reach me at"
              tail="to start."
              type="email"
              placeholder="example@email.com*"
              autoComplete="email"
              required
              value={email}
              onChange={setEmail}
            />

            <SentenceField
              id={`${uid}-phone`}
              lead="WhatsApp me on"
              type="tel"
              mono
              placeholder="03XX-XXXXXXX*"
              autoComplete="tel"
              required
              value={phone}
              onChange={setPhone}
            />

            <SentenceField
              id={`${uid}-roll`}
              lead={isUetNewCampusOnly ? "My UET reg. number is" : "My roll number is"}
              mono
              required={isUetNewCampusOnly}
              placeholder={
                isUetNewCampusOnly
                  ? "2024-CS-412*"
                  : "2024-CS-412 (optional)"
              }
              value={rollNumber}
              onChange={setRollNumber}
            />

            {event.requiresGameTag && (
              <SentenceField
                id={`${uid}-tag`}
                lead={`My ${tagLabel} is`}
                mono
                inputMode={numericUidOnly ? "numeric" : undefined}
                placeholder={`${event.gameTagPlaceholder || (numericUidOnly ? "Numeric UID (8–12 digits)" : "PlayerTag")}${event.gameTagOptional ? " (optional)" : "*"}`}
                required={!event.gameTagOptional}
                value={gameTag}
                onChange={(v) =>
                  setGameTag(numericUidOnly ? sanitizeNumericUidInput(v) : v)
                }
              />
            )}
          </div>

          {/* 02 — SQUAD / DUO ROSTER */}
          {event.teamMode !== "solo" && rosterStep && (
            <div className="space-y-7">
              <SectionHead
                step={rosterStep}
                title="Squad Roster"
                aside={
                  <span className="font-mono text-xs tabular-data text-white/60">
                    {event.minTeamSize === event.maxTeamSize
                      ? `${event.maxTeamSize} Players`
                      : `${event.minTeamSize}–${event.maxTeamSize} Members`}
                  </span>
                }
              />

              <SentenceField
                id={`${uid}-team`}
                lead="We play as"
                placeholder="Squad / team name*"
                required
                value={teamName}
                onChange={setTeamName}
              />

              <div>
                <p className={`${LEGEND} mb-4`}>
                  {numericUidOnly ? `Teammates (${tagLabel}s only)` : "Teammates"}
                </p>
                <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                  {teammates.map((member, idx) => {
                    const isRequired = idx + 2 <= event.minTeamSize;
                    return (
                      <div key={idx} className="flex items-end gap-3">
                        <label
                          htmlFor={`${uid}-m-${idx}`}
                          className="shrink-0 pb-2.5 font-mono text-xs font-bold text-[#FF8B9A]"
                        >
                          P{idx + 2}
                          <span className="sr-only">
                            {numericUidOnly ? ` ${tagLabel}` : " teammate details"}
                          </span>
                        </label>
                        <input
                          id={`${uid}-m-${idx}`}
                          type="text"
                          inputMode={numericUidOnly ? "numeric" : undefined}
                          required={isRequired}
                          value={member}
                          onChange={(e) =>
                            setTeammate(
                              idx,
                              numericUidOnly
                                ? sanitizeNumericUidInput(e.target.value)
                                : e.target.value
                            )
                          }
                          placeholder={
                            numericUidOnly
                              ? `${tagLabel} (digits only)${isRequired ? "*" : " (optional)"}`
                              : isUetNewCampusOnly
                                ? `Name · Reg. No${event.requiresGameTag ? ` · ${tagLabel}` : ""}${isRequired ? "*" : " (optional)"}`
                                : `Name${event.requiresGameTag ? ` · ${tagLabel}` : ""}${isRequired ? "*" : " (optional)"}`
                          }
                          className={`${UNDERLINE} ${numericUidOnly ? "font-mono" : ""}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 03 — ENTRY & PAYMENT */}
          {(baseFeePkr > 0 || isTbd) && (
            <div className="space-y-7">
              <SectionHead
                step={paymentStep}
                title={
                  isTbd
                    ? "Pre-Registration"
                    : isFree
                      ? "Coupon Applied — Free Entry"
                      : `${payment.providerName || "Payment"} Verification`
                }
                aside={
                  <span className="inline-flex items-center gap-2 font-mono text-sm font-bold tabular-data text-[#FFD6B8]">
                    {!isTbd && discountPkr > 0 && (
                      <span className="text-xs text-white/45 line-through">
                        {formatPkr(baseFeePkr)}
                      </span>
                    )}
                    <span>{isTbd ? "TBD" : isFree ? "FREE" : formatPkr(effectiveFeePkr)}</span>
                  </span>
                }
              />

              {/* Coupon code bar */}
              {!isTbd && baseFeePkr > 0 && (
                <div className="rounded-2xl border border-white/15 bg-[#1a114f]/70 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#ffc2a9]">
                      <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Have a coupon code?</span>
                    </div>

                    {appliedCoupon ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34d399]/50 bg-[#10b981]/18 px-3 py-1 font-mono text-xs font-bold text-[#6ee7b7]">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          {appliedCoupon.code} ·{" "}
                          {appliedCoupon.discountType === "percent"
                            ? `${appliedCoupon.discountValue}% off`
                            : `${formatPkr(appliedCoupon.discountValue)} off`}{" "}
                          (−{formatPkr(discountPkr)})
                        </span>
                        <button
                          type="button"
                          onClick={removeCoupon}
                          aria-label="Remove coupon"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white/75 transition-colors hover:border-white hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) =>
                            setCouponInput(e.target.value.toUpperCase())
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void applyCoupon();
                            }
                          }}
                          placeholder="Enter code (e.g. EARLY20)"
                          aria-label="Coupon code"
                          className="h-10 min-w-0 flex-1 rounded-full border border-white/25 bg-[#120b3b] px-4 font-mono text-xs uppercase tracking-wider text-white placeholder:normal-case placeholder:tracking-normal placeholder:text-white/40 outline-none focus:border-[#FF2E88] sm:w-52"
                        />
                        <button
                          type="button"
                          disabled={couponBusy || !couponInput.trim()}
                          onClick={() => void applyCoupon()}
                          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FF2E88] px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {couponBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            "Apply"
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                  {couponError && (
                    <p className="mt-2 text-xs font-medium text-[#fca5a5]">
                      {couponError}
                    </p>
                  )}
                </div>
              )}

              {isTbd ? (
                <div className="flex items-start gap-3 rounded-2xl border border-white/20 bg-[#18104a]/80 p-4">
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD6B8]"
                    aria-hidden="true"
                  />
                  <p className="text-sm leading-relaxed text-white/80">
                    Entry fee for {event.shortName} is TBD. Submit your registration
                    now with zero payment required — we&apos;ll notify you before
                    match day.
                  </p>
                </div>
              ) : isFree ? (
                <div className="flex items-start gap-3 rounded-2xl border border-[#34d399]/40 bg-[#10b981]/12 p-4">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#34d399]"
                    aria-hidden="true"
                  />
                  <p className="text-sm leading-relaxed text-white/90">
                    Coupon <strong className="font-mono text-[#6ee7b7]">{appliedCoupon?.code}</strong>{" "}
                    covers the full entry fee ({formatPkr(baseFeePkr)} → <strong>PKR 0</strong>). No payment
                    or screenshot is required — submit below to confirm your pass immediately.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-8">
                  {/* QR standee */}
                  <div className="mx-auto w-full max-w-[400px] lg:sticky lg:top-6">
                    <div
                      className="rounded-[20px]"
                    >
                      <div className="rounded-[20px] bg-white p-4 text-[#111111] sm:p-5">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111]/60">
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            Scan to pay
                          </span>
                          <span className="rounded-full bg-[#24196b] px-2.5 py-1 font-mono text-[11px] font-bold tabular-data text-white">
                            {formatPkr(effectiveFeePkr)}
                          </span>
                        </div>

                        {payment.qrImagePath && (
                          <Image
                            src={payment.qrImagePath}
                            alt={`ACM UET NC ${payment.providerName || "Payment"} QR Code`}
                            width={972}
                            height={1140}
                            sizes="(min-width: 1024px) 400px, 92vw"
                            priority
                            className="h-auto w-full rounded-2xl object-contain"
                          />
                        )}

                        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[#24196b]/[0.06] px-3.5 py-2.5">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111111]/50">
                              Account number
                            </p>
                            <p className="truncate font-mono text-sm font-bold tabular-data text-[#111111]">
                              {payment.accountNumber}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={copyPaymentNumber}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[#24196b] px-3.5 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-85"
                          >
                            {copiedNumber ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-7">
                    {/* Amount due */}
                    <div className="rounded-[20px] bg-[#2b1d7a] p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className={LEGEND}>Amount due</p>
                          <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
                            <p className="gamathon-climate text-4xl leading-none text-[#FFD6B8]">
                              {formatPkr(effectiveFeePkr)}
                            </p>
                            {discountPkr > 0 && (
                              <span className="font-mono text-sm font-bold text-white/45 line-through tabular-data">
                                {formatPkr(baseFeePkr)}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                          <QrCode
                            className="h-5 w-5 text-[var(--payment-gold)]"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-white/10 pt-3 text-xs text-white/70">
                        <span className="font-semibold text-white">
                          {payment.accountTitle}
                        </span>
                        {payment.providerName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{payment.providerName}</span>
                          </>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-white/60">
                        Scan the QR, pay the exact amount, then enter your TID and
                        attach the receipt below.
                      </p>
                    </div>

                    <SentenceField
                      id={`${uid}-tid`}
                      lead="My payment TID is"
                      mono
                      placeholder="Transaction / reference ID"
                      required
                      value={paymentTid}
                      onChange={setPaymentTid}
                    />

                    <SentenceField
                      id={`${uid}-sender`}
                      lead="Sent from"
                      placeholder="Name · 0301-XXXXXXX (optional)"
                      value={paymentSender}
                      onChange={setPaymentSender}
                    />

                    {/* Receipt screenshot */}
                    <div>
                      <span className={`${LEGEND} mb-3 block`}>
                        Payment receipt screenshot *
                      </span>
                      <input
                        ref={fileInputRef}
                        id={`${uid}-proof`}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) =>
                          handleFileSelect(e.target.files?.[0] ?? null)
                        }
                        className="sr-only"
                      />

                      {proofPreviewUrl && proofFile ? (
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--free-border)] bg-[var(--free-bg)] p-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={proofPreviewUrl}
                              alt="Uploaded payment screenshot preview"
                              className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-white">
                                {proofFile.name}
                              </p>
                              <p className="font-mono text-[11px] font-semibold tabular-data text-[var(--free-ink)]">
                                {(proofFile.size / 1024).toFixed(0)} KB · Attached
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="cursor-pointer rounded-full border border-white/30 px-3 py-1 text-xs font-semibold text-white transition-colors hover:border-white"
                            >
                              Swap
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFileSelect(null)}
                              aria-label="Remove payment screenshot"
                              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white/70 transition-colors hover:text-[var(--error-ink)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                          }}
                          onDragLeave={() => setIsDragging(false)}
                          onDrop={handleDrop}
                          onClick={() => fileInputRef.current?.click()}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              fileInputRef.current?.click();
                            }
                          }}
                          role="button"
                          tabIndex={0}
                          className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed px-5 py-5 transition-colors ${isDragging
                            ? "border-[#FF2E88] bg-[#FF2E88]/15"
                            : "border-white/35 bg-white/5 hover:border-[#FF2E88]"
                            }`}
                        >
                          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
                            <Upload className="h-5 w-5 text-[#FF8B9A]" aria-hidden="true" />
                          </span>
                          <div className="text-left">
                            <p className="text-sm font-bold text-white">
                              Drop NayaPay screenshot or click to upload
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/60">
                              <FileImage className="h-3 w-3" aria-hidden="true" />
                              PNG, JPG or WebP (max 5 MB) showing TID &amp; amount
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {isUetNewCampusOnly && (
            <label
              htmlFor={`${uid}-campus-confirm`}
              className="flex cursor-pointer items-start gap-3.5 rounded-2xl border border-white/18 bg-[#18104a]/75 p-4 transition-colors hover:border-[#FF2E88]/60 has-[:checked]:border-[#34d399]/50 has-[:checked]:bg-[#0f2928]/45"
            >
              <input
                id={`${uid}-campus-confirm`}
                type="checkbox"
                required
                checked={campusEligibilityConfirmed}
                onChange={(e) => setCampusEligibilityConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#FF2E88]"
              />
              <span className="text-xs leading-relaxed text-white/85 sm:text-sm">
                I confirm that{" "}
                {event.teamMode === "solo"
                  ? "I am a currently enrolled, active student"
                  : "I and all squadmates are currently enrolled, active students"}{" "}
                of{" "}
                <strong className="text-white">{UET_NEW_CAMPUS_LABEL}</strong>{" "}
                (alumni and external students are not eligible for{" "}
                {event.shortName}).
              </span>
            </label>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[var(--error-border)] bg-[var(--error-bg)] px-4 py-3 text-xs font-medium text-[var(--error-ink)] sm:text-sm"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-ink)]"
                aria-hidden="true"
              />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Submit row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-6">
            {registrationClosed ? (
              <p className="text-xs text-white/60">
                Registration will open once bracket details are announced.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-[#ffc2a9]">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  Registration closes {eventInfo.registrationDeadlineLabel}
                </span>
                <p className="text-xs text-white/60">
                  Your event pass is issued as soon as you submit
                </p>
              </div>
            )}
            <OchiButton
              type="submit"
              disabled={submitting || registrationClosed}
              variant="arena"
              title={
                registrationClosed
                  ? "Registration Opens Soon"
                  : submitting
                    ? "Issuing Pass..."
                    : `Lock Slot · ${event.shortName}`
              }
              icon={
                submitting ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Gamepad2 size={16} aria-hidden="true" />
                )
              }
            />
          </div>
        </fieldset>
      </form>

      {/* Sticky live pass preview (same language as Contact's desk card, in arena colors) */}
      {showPassPreview && (
        <aside
          aria-label="Live event pass preview"
          className="hidden xl:block"
        >
          <div className="sticky top-24">
            <div className="flex items-center justify-between gap-3 pb-3">
              <span className="flex items-center gap-2.5">
                <span className="gamathon-climate text-lg uppercase text-white">
                  Your pass
                </span>
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-data ${isTbd
                  ? "border-white/25 text-white/80"
                  : isFree
                    ? "border-[#34d399]/50 text-[#34d399]"
                    : "border-white/30 text-white"
                  }`}
              >
                {feeText}
              </span>
            </div>

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px] border border-white/15 bg-black">
              <Image
                src={event.image}
                alt={event.name}
                fill
                sizes="340px"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#120b38] via-[#120b38]/25 to-transparent"
              />
              <div className="absolute left-3.5 top-3 opacity-95">
                <AcmLogo variant="color-light-text" className="h-6 w-auto" />
              </div>
              <h4 className="gamathon-climate absolute inset-x-4 bottom-3.5 text-2xl uppercase leading-[0.95] text-white">
                {event.name}
              </h4>
            </div>

            <dl className="mt-4 text-xs">
              <div className="flex items-baseline justify-between gap-4 border-b border-white/15 py-3">
                <dt className="shrink-0 text-xs text-white/50">
                  Pass holder
                </dt>
                <dd className="min-w-0 truncate text-right font-bold text-white">
                  {fullName.trim() || "Your Name"}
                </dd>
              </div>
              {event.teamMode !== "solo" && (
                <div className="flex items-baseline justify-between gap-4 border-b border-white/15 py-3">
                  <dt className="shrink-0 text-xs text-white/50">
                    Squad / team
                  </dt>
                  <dd className="min-w-0 truncate text-right font-bold text-white">
                    {teamName.trim() || "Squad Name"}
                  </dd>
                </div>
              )}
              {event.requiresGameTag && (
                <div className="flex items-baseline justify-between gap-4 border-b border-white/15 py-3">
                  <dt className="shrink-0 text-xs text-white/50">
                    Gamer tag
                  </dt>
                  <dd className="min-w-0 truncate text-right font-mono font-semibold text-white/90">
                    {gameTag.trim() || "—"}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 border-b border-white/15 py-3">
                <dt className="shrink-0 text-xs text-white/50">
                  Campus
                </dt>
                <dd className="min-w-0 truncate text-right font-semibold text-white/90">
                  {university.trim() || "UET New Campus / Visiting"}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex items-center justify-between gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1 font-medium text-white/85">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${isFree || isTbd || proofFile ? "bg-[#34d399]" : "bg-[#FF2E88]"
                    }`}
                />
                {isTbd
                  ? "Pre-reg open"
                  : isFree
                    ? "Instant lock"
                    : proofFile
                      ? "Proof ready"
                      : "Awaiting proof"}
              </span>
              <span className="font-mono tabular-data text-white/50">
                UET NC · 26–27
              </span>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
