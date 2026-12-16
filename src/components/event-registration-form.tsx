"use client";

import Image from "next/image";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileImage,
  Gamepad2,
  Hash,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
} from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import type { ChapterEvent, PaymentTreasuryConfig } from "@/data/events";
import { emptyPaymentConfig } from "@/lib/gamathon-config-types";
import { downloadPassImage, printPassImage } from "@/lib/pass-image";
import { formatPkr } from "@/lib/utils";
import { AcmLogo } from "./acm-logo";
import { OchiButton } from "./ochi/rounded-button";

interface IssuedPass {
  passCode: string;
  submittedAt: string;
  eventId: string;
  eventName: string;
  trackLabel: string | null;
  feePkr: number;
  paymentStatus: "FREE_CONFIRMED" | "PROOF_SUBMITTED_PENDING_VERIFY";
  fullName: string;
  university: string;
  teamName: string | null;
  gameTag: string | null;
  paymentTid: string | null;
  hasProofUpload: boolean;
}

interface EventRegistrationFormProps {
  event: ChapterEvent;
  payment?: PaymentTreasuryConfig;
  showPassPreview?: boolean;
  variant?: "ochi" | "arena";
  onSuccess?: (pass: IssuedPass) => void;
}

export function EventRegistrationForm({
  event,
  payment = emptyPaymentConfig(),
  showPassPreview = true,
  variant = "ochi",
  onSuccess,
}: EventRegistrationFormProps) {
  const uid = useId();
  const isOchi = variant === "ochi";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    event.tracks?.[0]?.id ?? ""
  );
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [university, setUniversity] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teammates, setTeammates] = useState<string[]>(() =>
    Array.from({ length: Math.max(0, event.maxTeamSize - 1) }, () => "")
  );
  const [gameTag, setGameTag] = useState("");
  const [paymentTid, setPaymentTid] = useState("");
  const [paymentSender, setPaymentSender] = useState("");

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [copiedNumber, setCopiedNumber] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [issuedPass, setIssuedPass] = useState<IssuedPass | null>(null);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    };
  }, [proofPreviewUrl]);

  const activeTrack =
    event.tracks?.find((t) => t.id === selectedTrackId) ?? null;
  const effectiveFeePkr = activeTrack ? activeTrack.feePkr : event.feePkr;
  const isTbd = Boolean(event.feeIsTbd);
  const isFree = !isTbd && effectiveFeePkr <= 0;
  const requiresPayment = !isTbd && effectiveFeePkr > 0;

  // Theme tokens for Arena (Gamathon) vs Ochi (Chapter Events)
  const accentHex = isOchi ? "#FF6B1A" : "#FF2E88";
  const accentText = isOchi ? "text-[#FF6B1A]" : "text-[#FF8B9A]";
  const dividerClass = isOchi
    ? "border-[rgba(241,241,241,0.16)]"
    : "border-white/14";
  const labelClass = isOchi
    ? "text-[#A3A3A3]"
    : "text-[#d4cdf4]";
  const inputBase = isOchi
    ? "w-full rounded-xl border border-[rgba(241,241,241,0.18)] bg-[#111111] text-[#F1F1F1] placeholder:text-[#666666] focus:border-[#FF6B1A] focus:bg-[#141414] focus:outline-none transition-colors"
    : "w-full rounded-xl border border-white/16 bg-[#1a114d]/80 text-white placeholder:text-white/40 focus:border-[#FF2E88] focus:bg-[#1f155c] focus:outline-none transition-colors";
  const subSurface = isOchi
    ? "border-[rgba(241,241,241,0.16)] bg-[#151515]"
    : "border-white/15 bg-[#1a114d]/55";
  const passBg = isOchi ? "bg-logo-ground" : "bg-[#1a114d]";
  const notchBg = isOchi ? "bg-[#181818]" : "bg-[#120b38]";

  const handleFileSelect = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
      setProofFile(null);
      setProofPreviewUrl(null);
      return;
    }

    const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!allowed.includes(file.type)) {
      setErrorMsg("Please upload a PNG, JPG, or WebP payment screenshot.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Screenshot file is larger than 5 MB. Please upload a smaller image.");
      return;
    }

    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    handleFileSelect(dropped);
  };

  const copyPaymentNumber = async () => {
    if (!payment.accountNumber) return;
    try {
      await navigator.clipboard.writeText(payment.accountNumber);
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 2000);
    } catch {
      // Clipboard fallback ignored quietly
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (requiresPayment && !proofFile) {
      setErrorMsg(
        `Please upload your ${payment.providerName || "payment"} confirmation screenshot before submitting.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.set("eventId", event.id);
      if (activeTrack) payload.set("trackId", activeTrack.id);
      payload.set("fullName", fullName.trim());
      payload.set("email", email.trim());
      payload.set("phone", phone.trim());
      payload.set("university", university.trim());
      payload.set("rollNumber", rollNumber.trim());
      if (event.teamMode !== "solo") {
        payload.set("teamName", teamName.trim());
        payload.set(
          "teammates",
          teammates
            .map((t) => t.trim())
            .filter(Boolean)
            .join(", ")
        );
      }
      if (event.requiresGameTag && gameTag.trim()) {
        payload.set("gameTag", gameTag.trim());
      }
      if (requiresPayment) {
        payload.set("paymentTid", paymentTid.trim());
        payload.set("paymentSender", paymentSender.trim());
        if (proofFile) {
          payload.set("paymentProof", proofFile);
        }
      }

      const res = await fetch("/api/registrations", {
        method: "POST",
        body: payload,
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Registration failed. Please check all fields.");
        return;
      }

      setIssuedPass(data.pass);
      onSuccess?.(data.pass);
    } catch {
      setErrorMsg(
        "Network error while submitting your registration. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setIssuedPass(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setRollNumber("");
    setTeamName("");
    setGameTag("");
    setPaymentTid("");
    setPaymentSender("");
    setTeammates(
      Array.from({ length: Math.max(0, event.maxTeamSize - 1) }, () => "")
    );
    handleFileSelect(null);
  };

  // --- ISSUED PASS CONFIRMATION TICKET ---
  if (issuedPass) {
    const passImage = {
      pass: issuedPass,
      eventImage: event.image,
      theme: isOchi ? ("ochi" as const) : ("arena" as const),
      isTbd,
    };
    return (
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--free-border)] bg-[var(--free-bg)] px-3.5 py-1 text-xs font-semibold text-[var(--free-ink)]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {issuedPass.paymentStatus === "FREE_CONFIRMED"
                ? "Slot Confirmed — Free Admission"
                : "Registration & Payment Proof Logged"}
            </span>
          </div>

          <h3 className="mt-4 font-founders uppercase text-4xl sm:text-5xl font-bold tracking-[-0.015em] text-white leading-none">
            Event Pass Issued
          </h3>
          <p className="mt-3 max-w-lg text-sm text-white/75 leading-relaxed">
            {issuedPass.paymentStatus === "FREE_CONFIRMED"
              ? "Your entry is confirmed. Keep your pass serial below and carry your university student ID for check-in."
              : "Your NayaPay TID and receipt screenshot have been queued for chapter treasury verification. Bring your pass code on match day."}
          </p>

          {event.whatsappGroupUrl && (
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#34d399]">
                  Official Participants Group
                </p>
                <p className="mt-1 text-xs leading-relaxed text-white/85">
                  Join our WhatsApp group for schedules, room IDs &amp; updates.
                </p>
              </div>
              <a
                href={event.whatsappGroupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#081c10] transition-opacity hover:opacity-90"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Join WhatsApp</span>
              </a>
            </div>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            {isOchi ? (
              <>
                <OchiButton
                  onClick={() => void printPassImage(passImage)}
                  title="Print Pass"
                  variant="light"
                  size="sm"
                  icon={<Printer size={14} aria-hidden="true" />}
                />
                <OchiButton
                  onClick={() => void downloadPassImage(passImage)}
                  title="Download Image"
                  variant="outline"
                  size="sm"
                  icon={<Download size={14} aria-hidden="true" />}
                />
                <OchiButton
                  onClick={resetForAnother}
                  title="Register Another"
                  variant="dark"
                  size="sm"
                />
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void printPassImage(passImage)}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-xs font-bold uppercase tracking-wider text-[#140d3b] hover:opacity-90 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  Print Pass
                </button>
                <button
                  type="button"
                  onClick={() => void downloadPassImage(passImage)}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/25 bg-[#1a114d] px-5 text-xs font-bold uppercase tracking-wider text-white hover:border-[#FF2E88] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download Image
                </button>
                <button
                  type="button"
                  onClick={resetForAnother}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/18 px-5 text-xs font-semibold uppercase tracking-wider text-white/75 hover:text-white cursor-pointer"
                >
                  Register Another
                </button>
              </>
            )}
          </div>
        </div>

        {/* Perforated Issued Ticket Card */}
        <div
          className={`w-full overflow-hidden rounded-[20px] border border-white/25 ${passBg} shadow-2xl`}
        >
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
            <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
              <AcmLogo variant="color-light-text" className="h-7 w-auto" />
              <span className="rounded-full bg-[#34d399]/20 border border-[#34d399]/50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#34d399] tabular-data">
                ISSUED
              </span>
            </div>
            <div className="absolute bottom-3 left-4 right-4">
              <p className="font-founders uppercase text-2xl font-bold text-white leading-none">
                {issuedPass.eventName}
              </p>
            </div>
          </div>

          <div className="p-5 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-white/55 block">
                  Participant
                </span>
                <span className="mt-0.5 block font-bold text-white truncate">
                  {issuedPass.fullName}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-white/55 block">
                  University
                </span>
                <span className="mt-0.5 block font-bold text-white truncate">
                  {issuedPass.university}
                </span>
              </div>
            </div>
            {issuedPass.teamName && (
              <div>
                <span className="text-[10px] uppercase tracking-wider text-white/55 block">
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

          {/* Perforated Ticket Tear Line */}
          <div className="relative flex items-center px-5">
            <span
              aria-hidden="true"
              className={`-ml-8 h-5 w-5 shrink-0 rounded-full ${notchBg}`}
            />
            <div className="mx-2 flex-1 border-t border-dashed border-white/25" />
            <span
              aria-hidden="true"
              className={`-mr-8 h-5 w-5 shrink-0 rounded-full ${notchBg}`}
            />
          </div>

          <div className="flex items-center justify-between px-5 py-4 font-mono tabular-data">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-white/50">
                Pass Serial
              </span>
              <span
                className="text-base font-bold"
                style={{ color: accentHex }}
              >
                {issuedPass.passCode}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[10px] uppercase tracking-wider text-white/50">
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

  let stepNumber = 1;
  const playerStep = String(stepNumber++).padStart(2, "0");
  const rosterStep =
    event.teamMode !== "solo" ? String(stepNumber++).padStart(2, "0") : null;
  const paymentStep = String(stepNumber++).padStart(2, "0");

  return (
    <div
      className={
        showPassPreview
          ? "grid grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1fr)_330px]"
          : "block"
      }
    >
      <form onSubmit={handleSubmit} className="space-y-8" noValidate>
        {/* Optional Track Selection */}
        {event.tracks && event.tracks.length > 0 && (
          <fieldset className="space-y-3">
            <legend className={`text-xs font-bold uppercase tracking-wider ${labelClass}`}>
              Select Track
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {event.tracks.map((track) => {
                const selected = track.id === selectedTrackId;
                return (
                  <label
                    key={track.id}
                    className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-4 transition-all ${selected
                      ? isOchi
                        ? "border-[#FF6B1A] bg-logo-ground"
                        : "border-[#FF2E88] bg-[#FF2E88]/15"
                      : `${subSurface} hover:border-white/35`
                      }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name={`${uid}-track`}
                        value={track.id}
                        checked={selected}
                        onChange={() => setSelectedTrackId(track.id)}
                        className="mt-1 accent-[var(--prism-orange)]"
                      />
                      <div>
                        <span className="block text-sm font-bold text-white">
                          {track.label}
                        </span>
                        {track.note && (
                          <span className="mt-0.5 block text-xs text-white/65">
                            {track.note}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-xs font-bold tabular-data ${accentText}`}
                    >
                      {track.feePkr === 0 ? "FREE" : formatPkr(track.feePkr)}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* SECTION 01: PLAYER / CAPTAIN DETAILS */}
        <div className="space-y-4">
          <div className={`flex items-center justify-between border-b pb-3 ${dividerClass}`}>
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-bold tabular-data"
                style={{ color: accentHex }}
              >
                {playerStep}
              </span>
              <h3 className="font-founders uppercase text-2xl font-bold tracking-wide text-white leading-none">
                {event.teamMode === "solo" ? "Player Details" : "Captain / IGL Details"}
              </h3>
            </div>
            {event.interUniversity && (
              <span className={`font-mono text-[11px] uppercase tracking-wider ${accentText}`}>
                All Universities Open
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${uid}-name`}
                className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
              >
                Full Name *
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden="true"
                />
                <input
                  id={`${uid}-name`}
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Muhammad Bilal"
                  className={`${inputBase} pl-10 pr-3.5 py-3 text-sm`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`${uid}-email`}
                className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
              >
                Email Address *
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden="true"
                />
                <input
                  id={`${uid}-email`}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                  className={`${inputBase} pl-10 pr-3.5 py-3 text-sm`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`${uid}-phone`}
                className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
              >
                WhatsApp Number *
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden="true"
                />
                <input
                  id={`${uid}-phone`}
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className={`${inputBase} pl-10 pr-3.5 py-3 font-mono text-sm`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`${uid}-uni`}
                className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
              >
                University / Campus *
              </label>
              <div className="relative">
                <Building2
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden="true"
                />
                <input
                  id={`${uid}-uni`}
                  type="text"
                  required
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="UET New Campus, FAST, NUST, LUMS..."
                  className={`${inputBase} pl-10 pr-3.5 py-3 text-sm`}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={`${uid}-roll`}
                className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
              >
                Roll No. / Student ID
              </label>
              <div className="relative">
                <Hash
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden="true"
                />
                <input
                  id={`${uid}-roll`}
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="2024-CS-412"
                  className={`${inputBase} pl-10 pr-3.5 py-3 font-mono text-sm`}
                />
              </div>
            </div>

            {event.requiresGameTag && (
              <div>
                <label
                  htmlFor={`${uid}-tag`}
                  className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
                >
                  {event.gameTagLabel || "In-Game ID / Tag"}{" "}
                  {event.gameTagOptional ? "(Optional)" : "*"}
                </label>
                <div className="relative">
                  <Gamepad2
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                    aria-hidden="true"
                  />
                  <input
                    id={`${uid}-tag`}
                    type="text"
                    required={!event.gameTagOptional}
                    value={gameTag}
                    onChange={(e) => setGameTag(e.target.value)}
                    placeholder={event.gameTagPlaceholder || "PlayerTag"}
                    className={`${inputBase} pl-10 pr-3.5 py-3 font-mono text-sm`}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SECTION 02: SQUAD / DUO ROSTER */}
        {event.teamMode !== "solo" && rosterStep && (
          <div className="space-y-4">
            <div className={`flex items-center justify-between border-b pb-3 ${dividerClass}`}>
              <div className="flex items-center gap-2.5">
                <span
                  className="font-mono text-xs font-bold tabular-data"
                  style={{ color: accentHex }}
                >
                  {rosterStep}
                </span>
                <h3 className="font-founders uppercase text-2xl font-bold tracking-wide text-white leading-none">
                  Squad Roster
                </h3>
              </div>
              <span className="font-mono text-xs text-white/60 tabular-data">
                {event.minTeamSize === event.maxTeamSize
                  ? `${event.maxTeamSize} Players`
                  : `${event.minTeamSize}–${event.maxTeamSize} Members`}
              </span>
            </div>

            <div>
              <label
                htmlFor={`${uid}-team`}
                className={`block text-xs font-semibold mb-1.5 ${labelClass}`}
              >
                Squad / Team Name *
              </label>
              <div className="relative">
                <Users
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                  aria-hidden="true"
                />
                <input
                  id={`${uid}-team`}
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="KSK Phantoms"
                  className={`${inputBase} pl-10 pr-3.5 py-3 text-sm`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {teammates.map((member, idx) => (
                <div key={idx}>
                  <label
                    htmlFor={`${uid}-m-${idx}`}
                    className={`block text-xs font-medium mb-1 ${labelClass}`}
                  >
                    Player {idx + 2} Name &amp; IGN{" "}
                    {idx + 2 <= event.minTeamSize ? "*" : "(Optional)"}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/70">
                      P{idx + 2}
                    </span>
                    <input
                      id={`${uid}-m-${idx}`}
                      type="text"
                      required={idx + 2 <= event.minTeamSize}
                      value={member}
                      onChange={(e) => {
                        const next = [...teammates];
                        next[idx] = e.target.value;
                        setTeammates(next);
                      }}
                      placeholder={`Player ${idx + 2} · IGN / UID`}
                      className={`${inputBase} pl-11 pr-3 py-2.5 text-sm`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 03: ENTRY & PAYMENT VERIFICATION */}
        <div className="space-y-4">
          <div className={`flex items-center justify-between border-b pb-3 ${dividerClass}`}>
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 font-mono text-xs font-bold tabular-data text-[#111111]"
                style={{ backgroundColor: accentHex }}
              >
                {paymentStep}
              </span>
              <h3 className="font-founders uppercase text-2xl font-bold tracking-wide text-white leading-none">
                {isTbd
                  ? "Pre-Registration"
                  : isFree
                    ? "Free Entry Confirmation"
                    : "NayaPay Verification"}
              </h3>
            </div>
            <span
              className="rounded-full border px-3 py-1 font-mono text-sm font-bold tabular-data"
              style={{
                color: isFree ? "#34d399" : accentHex,
                borderColor: `${isFree ? "#34d399" : accentHex}59`,
                backgroundColor: `${isFree ? "#34d399" : accentHex}14`,
              }}
            >
              {isTbd ? "TBD" : isFree ? "PKR 0 · FREE" : formatPkr(effectiveFeePkr)}
            </span>
          </div>

          {isTbd ? (
            <div className={`flex items-start gap-3 rounded-xl border p-4 ${subSurface}`}>
              <ShieldCheck
                className={`mt-0.5 h-5 w-5 shrink-0 ${accentText}`}
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                Entry fee for {event.shortName} is TBD. Submit your registration
                now with zero payment required—we&apos;ll notify you before match day.
              </p>
            </div>
          ) : isFree ? (
            <div className="flex items-start gap-3 rounded-xl border border-[var(--free-border)] bg-[var(--free-bg)] p-4">
              <ShieldCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--free-ink)]"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Zero registration fee — no NayaPay transfer or screenshot
                required. Submit directly to receive your Event Pass.
              </p>
            </div>
          ) : (
            <div className={`relative overflow-hidden rounded-[32px] border ${subSurface}`}>
              {/* Ambient accent glow behind the QR */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 h-[460px] w-[460px] -translate-x-1/2 -translate-y-1/4 rounded-full opacity-25 blur-[100px]"
                style={{ backgroundColor: accentHex }}
              />

              {/* STEP 1 — Scan & pay (QR hero) */}
              <div className="relative flex flex-col items-center px-4 pb-8 pt-8 text-center sm:px-8 sm:pt-10">
                <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/65">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold text-[#111111]"
                    style={{ backgroundColor: accentHex }}
                  >
                    1
                  </span>
                  Scan &amp; pay
                </span>

                <p className="mt-4 font-mono text-5xl font-bold leading-none text-white tabular-data sm:text-6xl">
                  {formatPkr(effectiveFeePkr)}
                </p>
                <p className="mt-2 text-xs text-white/60">
                  Amount due · please pay the exact amount
                </p>

                <div className="mt-7 w-full max-w-[520px]">
                  {/* Large QR standee */}
                  <div
                    className="rounded-[34px] p-[2px] shadow-[0_32px_80px_-28px_rgba(0,0,0,0.75)]"
                    style={{
                      background: `linear-gradient(160deg, ${accentHex}, rgba(255,255,255,0.18) 50%, ${accentHex}80)`,
                    }}
                  >
                    <div className="relative rounded-[32px] bg-white p-7 text-[#111111] sm:p-10">
                      {[
                        "left-3 top-3 rounded-tl-2xl border-l-[3px] border-t-[3px]",
                        "right-3 top-3 rounded-tr-2xl border-r-[3px] border-t-[3px]",
                        "bottom-3 left-3 rounded-bl-2xl border-b-[3px] border-l-[3px]",
                        "bottom-3 right-3 rounded-br-2xl border-b-[3px] border-r-[3px]",
                      ].map((corner) => (
                        <span
                          key={corner}
                          aria-hidden="true"
                          className={`pointer-events-none absolute h-8 w-8 ${corner}`}
                          style={{ borderColor: accentHex }}
                        />
                      ))}
                      {payment.qrImagePath && (
                        <Image
                          src={payment.qrImagePath}
                          alt={`ACM UET NC ${payment.providerName || "Payment"} QR Code`}
                          width={972}
                          height={1140}
                          sizes="(min-width: 640px) 520px, 92vw"
                          priority
                          className="h-auto w-full object-contain"
                        />
                      )}
                    </div>
                  </div>

                  {/* Account details */}
                  <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/12 bg-black/25 p-4 text-left sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                        <QrCode
                          className="h-5 w-5 text-[var(--payment-gold)]"
                          aria-hidden="true"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">
                          {payment.accountTitle}
                        </p>
                        <p className="text-xs text-white/55">
                          {payment.providerName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className="font-mono text-sm font-bold text-white tabular-data">
                        {payment.accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={copyPaymentNumber}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#111111] transition-opacity hover:opacity-85"
                      >
                        {copiedNumber ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#0a7a5a]" aria-hidden="true" />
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

              {/* STEP 2 — Confirm payment */}
              <div className={`relative space-y-5 border-t bg-black/20 px-4 py-7 sm:px-8 ${dividerClass}`}>
                <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/65">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold text-[#111111]"
                    style={{ backgroundColor: accentHex }}
                  >
                    2
                  </span>
                  Confirm your payment
                </span>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`${uid}-tid`}
                      className={`mb-1.5 block text-xs font-semibold ${labelClass}`}
                    >
                      NayaPay TID *
                    </label>
                    <input
                      id={`${uid}-tid`}
                      type="text"
                      required
                      value={paymentTid}
                      onChange={(e) => setPaymentTid(e.target.value)}
                      placeholder="081249501823"
                      className={`${inputBase} px-3.5 py-3 font-mono text-sm`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${uid}-sender`}
                      className={`mb-1.5 block text-xs font-semibold ${labelClass}`}
                    >
                      Sender Name / Number
                    </label>
                    <input
                      id={`${uid}-sender`}
                      type="text"
                      value={paymentSender}
                      onChange={(e) => setPaymentSender(e.target.value)}
                      placeholder="Bilal · 0301-XXXXXXX"
                      className={`${inputBase} px-3.5 py-3 text-sm`}
                    />
                  </div>
                </div>

                {/* Receipt screenshot dropzone */}
                <div>
                  <span className={`mb-1.5 block text-xs font-semibold ${labelClass}`}>
                    Payment Receipt Screenshot *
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
                          alt="Uploaded NayaPay payment screenshot preview"
                          className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">
                            {proofFile.name}
                          </p>
                          <p className="font-mono text-[11px] font-semibold text-[var(--free-ink)] tabular-data">
                            {(proofFile.size / 1024).toFixed(0)} KB · Attached
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="cursor-pointer rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white hover:border-white"
                        >
                          Swap
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFileSelect(null)}
                          aria-label="Remove payment screenshot"
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 text-white/70 hover:text-[var(--error-ink)]"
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
                        ? "border-[#FF2E88] bg-[#FF2E88]/10"
                        : "border-white/25 bg-black/20 hover:border-white/50 hover:bg-black/30"
                        }`}
                    >
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10">
                        <Upload className={`h-5 w-5 ${accentText}`} aria-hidden="true" />
                      </span>
                      <div className="text-left">
                        <p className="text-sm font-bold text-white">
                          Drop NayaPay screenshot or click to upload
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/55">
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

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--error-border)] bg-[var(--error-bg)] px-4 py-3 text-xs sm:text-sm font-medium text-[var(--error-ink)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-ink)]"
              aria-hidden="true"
            />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Submit Row */}
        <div className={`flex flex-wrap items-center justify-between gap-4 border-t pt-6 ${dividerClass}`}>
          <p className="text-xs text-white/55">
            Instant Event Pass issued on submission.
          </p>
          {isOchi ? (
            <OchiButton
              type="submit"
              disabled={submitting}
              title={
                submitting
                  ? "Issuing Pass..."
                  : isTbd
                    ? `Register Interest`
                    : isFree
                      ? `Complete Free Registration`
                      : `Submit Registration (${formatPkr(effectiveFeePkr)})`
              }
              variant="orange"
              icon={
                submitting ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : undefined
              }
            />
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FF2E88] to-[#9A46FF] px-8 text-xs sm:text-sm font-bold uppercase tracking-wider text-white shadow-[0_8px_24px_rgba(255,46,136,0.35)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(255,46,136,0.5)] active:translate-y-0 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Issuing Pass...</span>
                </>
              ) : (
                <span>
                  {isTbd
                    ? `Register Interest · ${event.shortName}`
                    : isFree
                      ? `Lock Free Slot · ${event.shortName}`
                      : `Lock Slot · ${formatPkr(effectiveFeePkr)}`}
                </span>
              )}
            </button>
          )}
        </div>
      </form>

      {/* Remade Live Holographic Tournament Ticket Preview */}
      {showPassPreview && (
        <aside
          aria-label="Live event pass ticket preview"
          className="hidden xl:block"
        >
          <div
            className={`sticky top-24 overflow-hidden rounded-[20px] border border-white/20 ${passBg} shadow-2xl`}
          >
            {/* Ticket Cover Art Header */}
            <div className="relative h-40 w-full overflow-hidden bg-black">
              <Image
                src={event.image}
                alt={event.name}
                fill
                sizes="340px"
                className="object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-black/25"
              />
              <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between">
                <AcmLogo variant="color-light-text" className="h-7 w-auto" />
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-data ${isTbd
                    ? "bg-white/15 text-white border border-white/25"
                    : isFree
                      ? "bg-[#10b981]/25 text-[#34d399] border border-[#34d399]/50"
                      : "bg-black/65 text-white border border-white/25"
                    }`}
                >
                  {isTbd
                    ? "TBD"
                    : isFree
                      ? "FREE"
                      : formatPkr(effectiveFeePkr)}
                </span>
              </div>
              <div className="absolute bottom-3 left-4 right-4">
                <span className="font-mono text-[10px] uppercase tracking-widest text-white/65">
                  Live Pass Preview
                </span>
                <h4 className="font-founders uppercase text-2xl font-bold text-white leading-none mt-0.5">
                  {event.name}
                </h4>
              </div>
            </div>

            {/* Live Updating Ticket Fields */}
            <dl className="p-5 space-y-3 text-xs">
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-white/50">
                  Pass Holder
                </dt>
                <dd className="mt-0.5 font-bold text-white truncate">
                  {fullName.trim() || "Your Name"}
                </dd>
              </div>
              {event.teamMode !== "solo" && (
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-white/50">
                    Squad / Team
                  </dt>
                  <dd className="mt-0.5 font-bold text-white truncate">
                    {teamName.trim() || "Squad Name"}
                  </dd>
                </div>
              )}
              {event.requiresGameTag && (
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-white/50">
                    Gamer Tag / Handle
                  </dt>
                  <dd className="mt-0.5 font-mono font-semibold text-white/90 truncate">
                    {gameTag.trim() || "—"}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-white/50">
                  Campus
                </dt>
                <dd className="mt-0.5 font-semibold text-white/90 truncate">
                  {university.trim() || "UET New Campus / Visiting"}
                </dd>
              </div>
            </dl>

            {/* Perforated Tear Line */}
            <div className="relative flex items-center px-5">
              <span
                aria-hidden="true"
                className={`-ml-8 h-5 w-5 shrink-0 rounded-full ${notchBg}`}
              />
              <div className="mx-2 flex-1 border-t border-dashed border-white/25" />
              <span
                aria-hidden="true"
                className={`-mr-8 h-5 w-5 shrink-0 rounded-full ${notchBg}`}
              />
            </div>

            {/* Ticket Status Footer */}
            <div className="flex items-center justify-between px-5 py-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-white/80">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${isFree || isTbd || proofFile
                    ? "bg-[#34d399]"
                    : "bg-[#FF6B1A]"
                    }`}
                />
                {isTbd
                  ? "Pre-Reg Open"
                  : isFree
                    ? "Instant Lock"
                    : proofFile
                      ? "Proof Ready"
                      : "Awaiting Proof"}
              </span>
              <span className="font-mono text-white/50 tabular-data">
                UET NC · 26–27
              </span>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
