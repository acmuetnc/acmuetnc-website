"use client";

import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  RotateCcw,
  Tag,
  Ticket,
  X,
} from "lucide-react";
import { UET_NEW_CAMPUS_LABEL } from "@/data/contact";
import type { ChapterEvent } from "@/data/events";
import { GAMATHON_ORIGIN } from "@/lib/domains";
import {
  evaluateGamathonCoupon,
  extractCouponCodeFromNotes,
  formatCouponLabel,
  normalizeCouponCode,
  type GamathonConfig,
} from "@/lib/gamathon-config-types";
import { formatPkr } from "@/lib/utils";
import { TicketModal } from "../admin-modals";
import {
  isCashRegistration,
  matchesQuery,
  type AdminRegistration,
} from "../admin-types";
import {
  Badge,
  Btn,
  CopyText,
  EmptyState,
  ErrorNote,
  IconBtn,
  LinkBtn,
  PageHeader,
  SearchInput,
  Segmented,
  Toggle,
  cx,
  downloadCsv,
  formatStamp,
  timeAgo,
  useSlashFocus,
} from "../admin-ui";

const COLLECTOR_STORAGE_KEY = "acm-gamathon-cash-collector";

type DeskTab = "register" | "ledger";

interface CashDeskViewProps {
  config: GamathonConfig;
  registrations: AdminRegistration[];
  accessToken: string;
  adminEmail: string;
  onCreated: (reg: AdminRegistration) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
  onOpenRegistrations: (gameId?: string) => void;
  onOpenCoupons: () => void;
}

interface IssuedPassState {
  registration: AdminRegistration;
  emailSent: boolean;
  emailSkipped: boolean;
}

const FIELD_INPUT =
  "h-11 w-full rounded-[12px] border border-[rgba(241,241,241,0.16)] bg-[#111111] px-3.5 font-neue text-base text-[#F1F1F1] outline-none transition-colors placeholder:text-[#5f5f5f] hover:border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] disabled:opacity-45 sm:h-10 sm:text-sm";

function Label({
  text,
  hint,
  className,
  children,
}: {
  text: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-[#D4D4D4]">{text}</span>
        {hint && <span className="truncate text-[11px] text-[#737373]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function buildPassWhatsAppHref(reg: AdminRegistration): string | null {
  let digits = reg.phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  const statusUrl = `${GAMATHON_ORIGIN}/status?code=${encodeURIComponent(reg.passCode)}`;
  const lines = [
    `Assalam-o-Alaikum ${reg.fullName}!`,
    `Your Gamathon 4.0 registration is CONFIRMED (${reg.feePkr > 0 ? `Cash received: ${formatPkr(reg.feePkr)}` : "Free entry"}).`,
    `Game: ${reg.eventName}${reg.trackLabel ? ` (${reg.trackLabel})` : ""}`,
    `Pass Code: ${reg.passCode}`,
    ...(reg.teamName ? [`Team: ${reg.teamName}`] : []),
    `Check pass & unlock your Gamathon 4.0 Photo Frame: ${statusUrl}`,
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function CashDeskView({
  config,
  registrations,
  accessToken,
  adminEmail,
  onCreated,
  onNotify,
  onOpenRegistrations,
  onOpenCoupons,
}: CashDeskViewProps) {
  const tournaments = config.tournaments;
  const coupons = config.coupons;

  const [tab, setTab] = useState<DeskTab>("register");

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => tournaments[0]?.id ?? ""
  );
  const selectedEvent = useMemo(
    () => tournaments.find((t) => t.id === selectedEventId) ?? tournaments[0] ?? null,
    [tournaments, selectedEventId]
  );

  const [trackId, setTrackId] = useState<string>(
    () => tournaments[0]?.tracks?.[0]?.id ?? ""
  );
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [rollNumber, setRollNumber] = useState("");
  const [university, setUniversity] = useState(UET_NEW_CAMPUS_LABEL);
  const [teamName, setTeamName] = useState("");
  const [gameTag, setGameTag] = useState("");
  const [teammates, setTeammates] = useState<string[]>([]);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [receiptNumber, setReceiptNumber] = useState("");
  const [collectedBy, setCollectedBy] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(COLLECTOR_STORAGE_KEY)?.trim();
      return saved || adminEmail;
    } catch {
      return adminEmail;
    }
  });
  const [customFeeEnabled, setCustomFeeEnabled] = useState(false);
  const [customFeePkr, setCustomFeePkr] = useState("");
  const [adminNotes, setAdminNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastIssued, setLastIssued] = useState<IssuedPassState | null>(null);
  const [ticketReg, setTicketReg] = useState<AdminRegistration | null>(null);

  const [ledgerQuery, setLedgerQuery] = useState("");
  const [ledgerGameId, setLedgerGameId] = useState<string>("ALL");
  const ledgerSearchRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  useSlashFocus(ledgerSearchRef);

  const gamathonRegs = useMemo(
    () => registrations.filter((r) => r.category === "gamathon"),
    [registrations]
  );

  const cashRegs = useMemo(
    () =>
      gamathonRegs
        .filter((r) => isCashRegistration(r))
        .sort(
          (a, b) =>
            new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
        ),
    [gamathonRegs]
  );

  const couponUseCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of registrations) {
      if (r.paymentStatus === "PAYMENT_REJECTED") continue;
      const code = extractCouponCodeFromNotes(r.adminNotes);
      if (code) map.set(code, (map.get(code) ?? 0) + 1);
    }
    return map;
  }, [registrations]);

  const cashStats = useMemo(() => {
    let totalPkr = 0;
    const byEvent = new Map<string, { count: number; pkr: number }>();

    for (const r of cashRegs) {
      if (r.paymentStatus === "PAYMENT_VERIFIED") {
        totalPkr += r.feePkr;
      }
      const prev = byEvent.get(r.eventId) ?? { count: 0, pkr: 0 };
      prev.count += 1;
      if (r.paymentStatus === "PAYMENT_VERIFIED") prev.pkr += r.feePkr;
      byEvent.set(r.eventId, prev);
    }

    const totalGamathonVerifiedPkr = gamathonRegs.reduce(
      (sum, r) => (r.paymentStatus === "PAYMENT_VERIFIED" ? sum + r.feePkr : sum),
      0
    );

    return {
      totalPkr,
      totalCount: cashRegs.length,
      sharePct:
        totalGamathonVerifiedPkr > 0
          ? Math.round((totalPkr / totalGamathonVerifiedPkr) * 100)
          : 0,
      byEvent,
    };
  }, [cashRegs, gamathonRegs]);

  const activeTrack = useMemo(() => {
    if (!selectedEvent?.tracks?.length) return null;
    return (
      selectedEvent.tracks.find((t) => t.id === trackId) ??
      selectedEvent.tracks[0]
    );
  }, [selectedEvent, trackId]);

  const baseFeePkr = activeTrack
    ? activeTrack.feePkr
    : (selectedEvent?.feePkr ?? 0);

  const couponEval = useMemo(() => {
    if (!appliedCouponCode || !selectedEvent) return null;
    return evaluateGamathonCoupon({
      coupons,
      rawCode: appliedCouponCode,
      eventId: selectedEvent.id,
      baseFeePkr,
      usedCount: couponUseCounts.get(normalizeCouponCode(appliedCouponCode)) ?? 0,
    });
  }, [appliedCouponCode, selectedEvent, coupons, baseFeePkr, couponUseCounts]);

  const validCoupon = couponEval?.valid && couponEval.coupon ? couponEval : null;
  const discountedFeePkr = validCoupon ? validCoupon.finalFeePkr : baseFeePkr;

  const effectiveFeePkr = useMemo(() => {
    if (!customFeeEnabled) return discountedFeePkr;
    const parsed = Number(customFeePkr);
    return Number.isFinite(parsed) && parsed >= 0
      ? Math.round(parsed)
      : discountedFeePkr;
  }, [customFeeEnabled, customFeePkr, discountedFeePkr]);

  const quickCoupons = useMemo(() => {
    if (!selectedEvent || baseFeePkr <= 0) return [];
    return coupons.filter((c) => {
      if (!c.active) return false;
      if (
        c.applicableEventIds.length > 0 &&
        !c.applicableEventIds.includes(selectedEvent.id)
      ) {
        return false;
      }
      if (c.maxUses !== null) {
        const used = couponUseCounts.get(normalizeCouponCode(c.code)) ?? 0;
        if (used >= c.maxUses) return false;
      }
      return true;
    });
  }, [coupons, selectedEvent, baseFeePkr, couponUseCounts]);

  const requiredTeammates = selectedEvent
    ? Math.max(0, selectedEvent.minTeamSize - 1)
    : 0;
  const maxTeammates = selectedEvent
    ? Math.max(0, selectedEvent.maxTeamSize - 1)
    : 0;
  const numericUidOnly = Boolean(
    selectedEvent?.requiresGameTag && selectedEvent?.gameTagNumericOnly
  );
  const tagLabel = selectedEvent?.gameTagLabel || "In-Game ID";

  const filteredLedger = useMemo(() => {
    const q = ledgerQuery.trim().toLowerCase();
    return cashRegs.filter((r) => {
      if (ledgerGameId !== "ALL" && r.eventId !== ledgerGameId) return false;
      return matchesQuery(r, q);
    });
  }, [cashRegs, ledgerGameId, ledgerQuery]);

  const handleSelectEvent = (ev: ChapterEvent) => {
    setSelectedEventId(ev.id);
    setTrackId(ev.tracks?.[0]?.id ?? "");
    setCustomFeeEnabled(false);
    setCustomFeePkr("");
    setCouponFeedback(null);
    setFormError(null);
    const needed = Math.max(0, ev.minTeamSize - 1);
    setTeammates((prev) =>
      Array.from({ length: needed }, (_, idx) => prev[idx] ?? "")
    );
    if (!ev.interUniversity) {
      setUniversity(UET_NEW_CAMPUS_LABEL);
    }
  };

  const handleApplyCoupon = (raw?: string) => {
    if (!selectedEvent) return;
    const code = normalizeCouponCode(raw ?? couponInput);
    if (!code) {
      setCouponFeedback("Enter a coupon code.");
      return;
    }
    const res = evaluateGamathonCoupon({
      coupons,
      rawCode: code,
      eventId: selectedEvent.id,
      baseFeePkr,
      usedCount: couponUseCounts.get(code) ?? 0,
    });
    if (!res.valid || !res.coupon) {
      setAppliedCouponCode(null);
      setCouponFeedback(res.error || "Invalid coupon code.");
      return;
    }
    setAppliedCouponCode(res.coupon.code);
    setCouponInput(res.coupon.code);
    setCouponFeedback(null);
    setCustomFeeEnabled(false);
    setCustomFeePkr("");
  };

  const clearCoupon = () => {
    setAppliedCouponCode(null);
    setCouponInput("");
    setCouponFeedback(null);
  };

  const resetParticipantFields = (focusName = true) => {
    setFullName("");
    setPhone("");
    setEmail("");
    setRollNumber("");
    if (!selectedEvent?.interUniversity) {
      setUniversity(UET_NEW_CAMPUS_LABEL);
    }
    setTeamName("");
    setGameTag("");
    setTeammates(Array.from({ length: requiredTeammates }, () => ""));
    setReceiptNumber("");
    setAppliedCouponCode(null);
    setCouponInput("");
    setCouponFeedback(null);
    setCustomFeeEnabled(false);
    setCustomFeePkr("");
    setAdminNotes("");
    setFormError(null);
    if (focusName) {
      requestAnimationFrame(() => nameInputRef.current?.focus());
    }
  };

  const handleCollectorChange = (val: string) => {
    setCollectedBy(val);
    try {
      window.localStorage.setItem(COLLECTOR_STORAGE_KEY, val);
    } catch {
      /* ignore */
    }
  };

  const handleSubmitCash = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || submitting) return;
    setFormError(null);

    const cleanedTeammates = teammates.map((t) => t.trim()).filter(Boolean);

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/registrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          eventId: selectedEvent.id,
          trackId: activeTrack?.id ?? null,
          fullName,
          email,
          phone,
          university: selectedEvent.interUniversity
            ? university
            : UET_NEW_CAMPUS_LABEL,
          rollNumber,
          teamName: selectedEvent.teamMode === "solo" ? null : teamName || null,
          teammates: selectedEvent.teamMode === "solo" ? [] : cleanedTeammates,
          gameTag: selectedEvent.requiresGameTag ? gameTag : null,
          receiptNumber,
          collectedBy: collectedBy.trim() || adminEmail,
          couponCode: validCoupon ? validCoupon.coupon?.code : undefined,
          feeOverridePkr: customFeeEnabled ? effectiveFeePkr : undefined,
          adminNotes,
          sendEmail: sendEmail && Boolean(email.trim()),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.registration) {
        setFormError(data.error || "Could not save cash registration.");
        return;
      }

      const created = data.registration as AdminRegistration;
      const emailSent = Boolean(data.emailDelivery?.sent);
      const emailSkipped = Boolean(data.emailDelivery?.skipped);

      onCreated(created);
      setLastIssued({ registration: created, emailSent, emailSkipped });
      onNotify(
        "ok",
        `Pass ${created.passCode} issued for ${created.fullName} · ${
          created.feePkr > 0 ? formatPkr(created.feePkr) : "Free"
        }`
      );
      resetParticipantFields(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setFormError("Network error while saving registration. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const exportCashCsv = () => {
    const rows = [
      [
        "Pass code",
        "Timestamp",
        "Game",
        "Track",
        "Participant",
        "Roll no",
        "University",
        "Phone",
        "Email",
        "Team",
        "Teammates",
        "IGN / UID",
        "Cash PKR",
        "Coupon",
        "Receipt Ref",
        "Collected By",
        "Recorded By",
        "Notes",
      ],
      ...filteredLedger.map((r) => [
        r.passCode,
        r.submittedAt,
        r.eventName,
        r.trackLabel ?? "",
        r.fullName,
        r.rollNumber,
        r.university,
        r.phone,
        r.email,
        r.teamName ?? "",
        r.teammates.join("; "),
        r.gameTag ?? "",
        r.feePkr,
        extractCouponCodeFromNotes(r.adminNotes) ?? "",
        r.paymentTid ?? "",
        r.paymentSender ?? "",
        r.verifiedBy ?? "",
        r.adminNotes ?? "",
      ]),
    ];
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`gamathon-cash-ledger-${stamp}.csv`, rows);
  };

  const slotCount = Math.max(requiredTeammates, teammates.length);
  const teammateSlots = Array.from({ length: slotCount }, (_, i) => teammates[i] ?? "");

  return (
    <div className="pb-40 lg:pb-16">
      <PageHeader
        title="Cash desk"
        meta={
          <span className="tabular-data">
            {formatPkr(cashStats.totalPkr)} collected · {cashStats.totalCount}{" "}
            {cashStats.totalCount === 1 ? "pass" : "passes"}
          </span>
        }
        actions={
          <>
            <Btn
              size="sm"
              icon={<Tag className="h-3.5 w-3.5" />}
              onClick={onOpenCoupons}
            >
              Coupons
            </Btn>
            <Btn
              size="sm"
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => onOpenRegistrations(selectedEvent?.id)}
            >
              Registrations
            </Btn>
            <Btn
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={exportCashCsv}
              disabled={filteredLedger.length === 0}
            >
              CSV
            </Btn>
          </>
        }
      />

      <div className="mb-6 border-b border-white/10 pb-4">
        <Segmented<DeskTab>
          label="Cash desk view"
          value={tab}
          onChange={setTab}
          options={[
            { value: "register", label: "New entry" },
            { value: "ledger", label: "Ledger", count: cashStats.totalCount },
          ]}
        />
      </div>

      {/* ============================ TAB 1: REGISTER ============================ */}
      {tab === "register" && (
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
          <div className="min-w-0 space-y-6">
            {lastIssued && (
              <div className="rounded-[16px] border border-[#34d399]/40 bg-[#0e221b] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34d399]" aria-hidden="true" />
                    <CopyText
                      value={lastIssued.registration.passCode}
                      label="pass code"
                      className="font-mono text-sm font-bold text-[#FF6B1A]"
                    />
                    <span className="truncate text-sm font-medium text-[#F1F1F1]">
                      {lastIssued.registration.fullName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLastIssued(null)}
                    aria-label="Dismiss confirmation"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#a7f3d0]/70 hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="mt-1 text-xs text-[#a7f3d0]/80">
                  {lastIssued.registration.eventName} ·{" "}
                  {lastIssued.registration.feePkr > 0
                    ? formatPkr(lastIssued.registration.feePkr)
                    : "Free"}{" "}
                  ·{" "}
                  {lastIssued.emailSkipped
                    ? "Saved (no email)"
                    : lastIssued.emailSent
                      ? "Pass emailed"
                      : "Email failed"}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Btn
                    size="sm"
                    tone="light"
                    icon={<Printer className="h-3.5 w-3.5" />}
                    onClick={() => setTicketReg(lastIssued.registration)}
                  >
                    Ticket PNG
                  </Btn>
                  {(() => {
                    const wa = buildPassWhatsAppHref(lastIssued.registration);
                    return wa ? (
                      <LinkBtn
                        href={wa}
                        size="sm"
                        tone="success"
                        icon={<MessageCircle className="h-3.5 w-3.5" />}
                      >
                        WhatsApp
                      </LinkBtn>
                    ) : null;
                  })()}
                </div>
              </div>
            )}

            <form
              id="cash-desk-form"
              onSubmit={(e) => void handleSubmitCash(e)}
              className="divide-y divide-white/10 rounded-[18px] border border-white/12 bg-[#161616]"
            >
              {/* Game selector pills */}
              <div className="p-4 sm:p-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#A3A3A3]">Game</span>
                  {selectedEvent && (
                    <span className="font-mono text-xs text-[#A3A3A3]">
                      {selectedEvent.teamMode === "solo"
                        ? "Solo"
                        : `${selectedEvent.teamMode} · ${selectedEvent.minTeamSize}${
                            selectedEvent.maxTeamSize > selectedEvent.minTeamSize
                              ? `–${selectedEvent.maxTeamSize}`
                              : ""
                          } players`}
                    </span>
                  )}
                </div>

                <div
                  data-lenis-prevent
                  className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible"
                >
                  {tournaments.map((ev) => {
                    const active = ev.id === selectedEvent?.id;
                    const feeShort = ev.feeIsTbd
                      ? "TBD"
                      : ev.feePkr === 0
                        ? "Free"
                        : `${ev.feePkr}`;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => handleSelectEvent(ev)}
                        className={cx(
                          "inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors",
                          active
                            ? "border-[#FF6B1A] bg-[#FF6B1A] text-[#111111]"
                            : "border-white/15 bg-[#111111] text-[#E5E5E5] hover:border-white/35"
                        )}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: active ? "#111111" : ev.accentHex,
                          }}
                          aria-hidden="true"
                        />
                        <span>{ev.shortName}</span>
                        <span
                          className={cx(
                            "font-mono text-[11px] tabular-data",
                            active ? "text-[#111111]/75" : "text-[#8a8a8a]"
                          )}
                        >
                          {feeShort}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedEvent?.tracks && selectedEvent.tracks.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 pt-2">
                    <span className="text-xs text-[#8a8a8a]">Track:</span>
                    {selectedEvent.tracks.map((tr) => {
                      const active = activeTrack?.id === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => {
                            setTrackId(tr.id);
                            setCustomFeeEnabled(false);
                          }}
                          className={cx(
                            "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                            active
                              ? "border-white bg-white text-[#111111]"
                              : "border-white/15 text-[#D4D4D4] hover:border-white/35"
                          )}
                        >
                          <span>{tr.label}</span>
                          <span className="font-mono text-[11px] opacity-75 tabular-data">
                            {tr.feePkr === 0 ? "Free" : formatPkr(tr.feePkr)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Participant details */}
              <div className="space-y-4 p-4 sm:p-6">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Label
                    text={
                      selectedEvent?.teamMode === "solo"
                        ? "Full name"
                        : "Captain name"
                    }
                    hint="Required"
                  >
                    <input
                      ref={nameInputRef}
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ali Raza"
                      className={FIELD_INPUT}
                    />
                  </Label>

                  <Label text="Phone / WhatsApp" hint="Required">
                    <input
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className={FIELD_INPUT}
                    />
                  </Label>

                  <Label
                    text="Roll / Reg no"
                    hint={selectedEvent?.interUniversity ? "Optional" : "UET NC required"}
                  >
                    <input
                      type="text"
                      required={!selectedEvent?.interUniversity}
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="2024-CS-412"
                      className={FIELD_INPUT}
                    />
                  </Label>

                  <Label
                    text="Email"
                    hint={sendEmail ? "Sends verified pass" : "Optional"}
                  >
                    <input
                      type="email"
                      required={sendEmail}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@uet.edu.pk"
                      className={FIELD_INPUT}
                    />
                  </Label>

                  {selectedEvent?.interUniversity && (
                    <Label
                      text="University / Campus"
                      hint="Inter-university open"
                      className="sm:col-span-2"
                    >
                      <input
                        type="text"
                        value={university}
                        onChange={(e) => setUniversity(e.target.value)}
                        placeholder={UET_NEW_CAMPUS_LABEL}
                        className={FIELD_INPUT}
                      />
                    </Label>
                  )}

                  {selectedEvent && selectedEvent.teamMode !== "solo" && (
                    <Label
                      text="Team / Squad name"
                      hint={selectedEvent.teamMode === "squad" ? "Required" : "Optional"}
                      className={selectedEvent.requiresGameTag ? "" : "sm:col-span-2"}
                    >
                      <input
                        type="text"
                        required={selectedEvent.teamMode === "squad"}
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        placeholder="Shadow Squad"
                        className={FIELD_INPUT}
                      />
                    </Label>
                  )}

                  {selectedEvent?.requiresGameTag && (
                    <Label
                      text={tagLabel}
                      hint={numericUidOnly ? "8–12 digits" : "Required"}
                      className={selectedEvent.teamMode === "solo" ? "sm:col-span-2" : ""}
                    >
                      <input
                        type="text"
                        required
                        inputMode={numericUidOnly ? "numeric" : "text"}
                        value={gameTag}
                        onChange={(e) => setGameTag(e.target.value)}
                        placeholder={
                          selectedEvent.gameTagPlaceholder ||
                          (numericUidOnly ? "5123456789" : "In-game handle")
                        }
                        className={FIELD_INPUT}
                      />
                    </Label>
                  )}
                </div>

                {selectedEvent && selectedEvent.teamMode !== "solo" && maxTeammates > 0 && (
                  <div className="space-y-3 rounded-[14px] border border-white/10 bg-[#121212] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#D4D4D4]">
                        Teammates ({requiredTeammates} required
                        {maxTeammates > requiredTeammates
                          ? `, max ${maxTeammates}`
                          : ""}
                        )
                      </span>
                      {teammateSlots.length < maxTeammates && (
                        <button
                          type="button"
                          onClick={() => setTeammates([...teammateSlots, ""])}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[#FF6B1A] hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Add player
                        </button>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {teammateSlots.map((val, idx) => (
                        <Label
                          key={idx}
                          text={`Player ${idx + 2}`}
                          hint={
                            idx < requiredTeammates
                              ? numericUidOnly
                                ? "UID required"
                                : "Required"
                              : "Optional"
                          }
                        >
                          <input
                            type="text"
                            required={idx < requiredTeammates}
                            inputMode={numericUidOnly ? "numeric" : "text"}
                            value={val}
                            onChange={(e) => {
                              const next = [...teammateSlots];
                              next[idx] = e.target.value;
                              setTeammates(next);
                            }}
                            placeholder={
                              numericUidOnly ? "5123456789" : `Player ${idx + 2} name`
                            }
                            className={FIELD_INPUT}
                          />
                        </Label>
                      ))}
                    </div>
                  </div>
                )}

                <Toggle
                  compact
                  checked={sendEmail}
                  onChange={setSendEmail}
                  label="Email verified pass immediately"
                  hint={
                    sendEmail
                      ? "Sends ticket & WhatsApp group link on submit"
                      : "Email optional — share pass code via WhatsApp or print"
                  }
                  accent="#34d399"
                />
              </div>

              {/* Coupon & Cash Summary */}
              <div className="space-y-4 p-4 sm:p-6">
                {baseFeePkr > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4D4D4]">
                        <Tag className="h-3.5 w-3.5 text-[#FF6B1A]" aria-hidden="true" />
                        Coupon code
                      </span>
                      <button
                        type="button"
                        onClick={onOpenCoupons}
                        className="cursor-pointer text-xs text-[#8a8a8a] hover:text-[#F1F1F1]"
                      >
                        Manage coupons
                      </button>
                    </div>

                    {validCoupon && validCoupon.coupon ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#34d399]/35 bg-[#10b981]/10 px-3.5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#34d399]" aria-hidden="true" />
                          <span className="font-mono text-xs font-bold text-[#F1F1F1]">
                            {validCoupon.coupon.code}
                          </span>
                          <span className="text-xs text-[#a7f3d0]">
                            {formatCouponLabel(validCoupon.coupon)} (−{formatPkr(validCoupon.discountPkr)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={clearCoupon}
                          aria-label="Remove coupon"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#a7f3d0] hover:bg-white/10 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => {
                            setCouponInput(e.target.value.toUpperCase());
                            setCouponFeedback(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleApplyCoupon();
                            }
                          }}
                          placeholder="Enter code (e.g. EARLY20)"
                          aria-label="Coupon code"
                          className={cx(FIELD_INPUT, "flex-1 font-mono uppercase")}
                        />
                        <Btn
                          tone="neutral"
                          onClick={() => handleApplyCoupon()}
                          disabled={!couponInput.trim()}
                          className="h-11 sm:h-10"
                        >
                          Apply
                        </Btn>
                      </div>
                    )}

                    {couponFeedback && (
                      <p className="text-xs text-[#fca5a5]">{couponFeedback}</p>
                    )}

                    {quickCoupons.length > 0 && !validCoupon && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {quickCoupons.slice(0, 6).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleApplyCoupon(c.code)}
                            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-[#111111] px-2.5 font-mono text-[11px] text-[#D4D4D4] transition-colors hover:border-[#FF6B1A] hover:text-white"
                          >
                            <span className="font-bold text-[#FF6B1A]">{c.code}</span>
                            <span className="text-[#8a8a8a]">{formatCouponLabel(c)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <button
                    type="button"
                    onClick={() => setShowMoreOptions((v) => !v)}
                    aria-expanded={showMoreOptions}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-white/10 bg-[#121212] px-3.5 py-2.5 text-left text-xs text-[#A3A3A3] transition-colors hover:border-white/25 hover:text-[#F1F1F1]"
                  >
                    <span className="truncate">
                      Receipt #, collector &amp; notes ·{" "}
                      <span className="text-[#D4D4D4]">{collectedBy || adminEmail}</span>
                    </span>
                    <ChevronDown
                      className={cx(
                        "h-4 w-4 shrink-0 transition-transform duration-200",
                        showMoreOptions && "rotate-180"
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {showMoreOptions && (
                    <div className="mt-3 grid gap-3.5 rounded-[14px] border border-white/10 bg-[#121212] p-3.5 sm:grid-cols-2">
                      <Label text="Paper receipt #" hint="Auto if blank">
                        <input
                          type="text"
                          value={receiptNumber}
                          onChange={(e) => setReceiptNumber(e.target.value)}
                          placeholder="042"
                          className={FIELD_INPUT}
                        />
                      </Label>

                      <Label text="Collected by" hint="Remembered">
                        <input
                          type="text"
                          value={collectedBy}
                          onChange={(e) => handleCollectorChange(e.target.value)}
                          placeholder={adminEmail}
                          className={FIELD_INPUT}
                        />
                      </Label>

                      <Label text="Desk note" hint="Optional" className="sm:col-span-2">
                        <input
                          type="text"
                          value={adminNotes}
                          onChange={(e) => setAdminNotes(e.target.value)}
                          placeholder="e.g. CS Lobby Desk #1"
                          className={FIELD_INPUT}
                        />
                      </Label>

                      <div className="sm:col-span-2">
                        <Toggle
                          compact
                          checked={customFeeEnabled}
                          onChange={(next) => {
                            setCustomFeeEnabled(next);
                            if (next && !customFeePkr) {
                              setCustomFeePkr(String(discountedFeePkr));
                            }
                          }}
                          label="Custom cash override"
                          hint="Manually set collected PKR instead of game/coupon total"
                        />
                      </div>

                      {customFeeEnabled && (
                        <Label text="Cash collected (PKR)" hint="0 = Free" className="sm:col-span-2">
                          <input
                            type="number"
                            min={0}
                            max={100000}
                            step={50}
                            value={customFeePkr}
                            onChange={(e) => setCustomFeePkr(e.target.value)}
                            className={FIELD_INPUT}
                          />
                        </Label>
                      )}
                    </div>
                  )}
                </div>

                {formError && <ErrorNote>{formError}</ErrorNote>}

                {/* Desktop submit row */}
                <div className="hidden items-center justify-between gap-4 border-t border-white/10 pt-4 lg:flex">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xs text-[#8a8a8a]">Cash due</span>
                    <span className="font-founders text-[34px] font-semibold leading-none text-[#34d399] tabular-data">
                      {effectiveFeePkr > 0 ? formatPkr(effectiveFeePkr) : "Free"}
                    </span>
                    {effectiveFeePkr < baseFeePkr && (
                      <span className="font-mono text-xs text-[#737373] line-through tabular-data">
                        {formatPkr(baseFeePkr)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Btn
                      tone="ghost"
                      size="sm"
                      icon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={() => resetParticipantFields(true)}
                      disabled={submitting}
                    >
                      Clear
                    </Btn>
                    <Btn
                      type="submit"
                      tone="primary"
                      busy={submitting}
                      disabled={!selectedEvent}
                      icon={<Banknote className="h-4 w-4" />}
                    >
                      {effectiveFeePkr > 0 ? "Collect & Issue Pass" : "Issue Free Pass"}
                    </Btn>
                  </div>
                </div>
              </div>
            </form>

            {/* Mobile sticky thumb-reachable action bar */}
            <div className="fixed inset-x-0 bottom-16 z-30 border-t border-white/15 bg-[#141414]/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
              <div className="mx-auto flex max-w-[680px] items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#8a8a8a]">
                    {selectedEvent?.shortName ?? "Cash due"}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <span className="font-founders text-[28px] font-semibold leading-none text-[#34d399] tabular-data">
                      {effectiveFeePkr > 0 ? formatPkr(effectiveFeePkr) : "Free"}
                    </span>
                    {effectiveFeePkr < baseFeePkr && (
                      <span className="font-mono text-xs text-[#737373] line-through tabular-data">
                        {formatPkr(baseFeePkr)}
                      </span>
                    )}
                  </div>
                </div>
                <Btn
                  type="submit"
                  form="cash-desk-form"
                  tone="primary"
                  busy={submitting}
                  disabled={!selectedEvent}
                  icon={<Banknote className="h-4 w-4" />}
                  className="h-11 px-5"
                >
                  Issue Pass
                </Btn>
              </div>
            </div>
          </div>

          {/* Desktop side rail */}
          <aside className="hidden space-y-4 xl:sticky xl:top-6 xl:block">
            <div className="rounded-[18px] border border-white/12 bg-[#161616] p-5">
              <p className="text-xs text-[#8a8a8a]">Cash box total</p>
              <p className="mt-1 font-founders text-[42px] font-semibold leading-none text-[#34d399] tabular-data">
                {formatPkr(cashStats.totalPkr)}
              </p>
              <p className="mt-2 font-mono text-xs text-[#8a8a8a] tabular-data">
                {cashStats.totalCount} cash {cashStats.totalCount === 1 ? "pass" : "passes"} ·{" "}
                {cashStats.sharePct}% of Gamathon fees
              </p>
            </div>

            <div className="overflow-hidden rounded-[18px] border border-white/12 bg-[#161616]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
                <span className="text-xs font-medium text-[#D4D4D4]">Recent cash passes</span>
                <button
                  type="button"
                  onClick={() => setTab("ledger")}
                  className="cursor-pointer text-xs text-[#FF6B1A] hover:underline"
                >
                  View all ({cashStats.totalCount})
                </button>
              </div>
              {cashRegs.length === 0 ? (
                <p className="px-4 py-10 text-center text-xs text-[#737373]">
                  Walk-in passes issued today appear here.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {cashRegs.slice(0, 6).map((r) => (
                    <div
                      key={r.passCode}
                      className="flex items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#F1F1F1]">
                          {r.fullName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[#8a8a8a]">
                          {r.passCode} · {r.eventName} · {timeAgo(r.submittedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-[#34d399] tabular-data">
                          {r.feePkr > 0 ? formatPkr(r.feePkr) : "Free"}
                        </span>
                        <IconBtn
                          label={`Ticket ${r.passCode}`}
                          onClick={() => setTicketReg(r)}
                          className="h-8 w-8"
                        >
                          <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconBtn>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ============================ TAB 2: LEDGER ============================ */}
      {tab === "ledger" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="col-span-2 rounded-[16px] border border-white/12 bg-[#161616] p-4 sm:col-span-1">
              <p className="text-xs text-[#8a8a8a]">Cash collected</p>
              <p className="mt-1 font-founders text-[32px] font-semibold leading-none text-[#34d399] tabular-data sm:text-[36px]">
                {formatPkr(cashStats.totalPkr)}
              </p>
            </div>
            <div className="rounded-[16px] border border-white/12 bg-[#161616] p-4">
              <p className="text-xs text-[#8a8a8a]">Cash passes</p>
              <p className="mt-1 font-founders text-[32px] font-semibold leading-none text-[#F1F1F1] tabular-data sm:text-[36px]">
                {cashStats.totalCount}
              </p>
            </div>
            <div className="rounded-[16px] border border-white/12 bg-[#161616] p-4">
              <p className="text-xs text-[#8a8a8a]">Share of fees</p>
              <p className="mt-1 font-founders text-[32px] font-semibold leading-none text-[#FF6B1A] tabular-data sm:text-[36px]">
                {cashStats.sharePct}%
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-[18px] border border-white/12 bg-[#161616]">
            <div className="flex flex-col gap-2.5 border-b border-white/10 p-4 sm:flex-row sm:items-center">
              <SearchInput
                ref={ledgerSearchRef}
                value={ledgerQuery}
                onChange={setLedgerQuery}
                placeholder="Search name, roll, pass, receipt..."
                className="flex-1"
              />
              <select
                aria-label="Filter ledger by game"
                value={ledgerGameId}
                onChange={(e) => setLedgerGameId(e.target.value)}
                className="h-10 rounded-full border border-[rgba(241,241,241,0.2)] bg-[#111111] px-3.5 font-neue text-xs text-[#F1F1F1] outline-none focus:border-[#FF6B1A]"
              >
                <option value="ALL">All games ({cashStats.totalCount})</option>
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.shortName} ({cashStats.byEvent.get(t.id)?.count ?? 0})
                  </option>
                ))}
              </select>
            </div>

            {filteredLedger.length === 0 ? (
              <EmptyState
                title="No cash entries"
                body={
                  cashRegs.length === 0
                    ? "Walk-in registrations you issue under New entry appear here."
                    : "No cash passes match that search or game filter."
                }
                action={
                  cashRegs.length === 0 ? (
                    <Btn tone="primary" size="sm" onClick={() => setTab("register")}>
                      Issue first pass
                    </Btn>
                  ) : undefined
                }
              />
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {filteredLedger.map((r) => {
                  const wa = buildPassWhatsAppHref(r);
                  const usedCoupon = extractCouponCodeFromNotes(r.adminNotes);
                  return (
                    <div
                      key={r.passCode}
                      className="flex flex-col gap-3 p-4 transition-colors hover:bg-white/[0.025] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <CopyText
                            value={r.passCode}
                            label="pass code"
                            className="font-mono text-xs font-bold text-[#FF6B1A]"
                          />
                          <Badge color="#34d399">
                            {r.feePkr > 0 ? formatPkr(r.feePkr) : "Free"}
                          </Badge>
                          {usedCoupon && <Badge color="#C9A3FF">{usedCoupon}</Badge>}
                          <span className="font-mono text-[11px] text-[#737373]">
                            {timeAgo(r.submittedAt)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-medium text-[#F1F1F1]">
                          {r.fullName}
                          {r.teamName ? (
                            <span className="text-[#8a8a8a]"> · {r.teamName}</span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#8a8a8a]">
                          {r.eventName}
                          {r.trackLabel ? ` (${r.trackLabel})` : ""}
                          {r.rollNumber ? ` · ${r.rollNumber}` : ""}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-[#6e6e6e]">
                          {r.paymentTid && <span>{r.paymentTid}</span>}
                          {r.paymentSender && <span>{r.paymentSender}</span>}
                          <span>{formatStamp(r.submittedAt)}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Btn
                          size="sm"
                          tone="neutral"
                          icon={<Ticket className="h-3.5 w-3.5" />}
                          onClick={() => setTicketReg(r)}
                        >
                          Ticket
                        </Btn>
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Send pass to ${r.fullName} on WhatsApp`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 text-[#F1F1F1] transition-colors hover:border-[#34d399] hover:bg-[#34d399] hover:text-[#0b1f17]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                        {r.email && (
                          <a
                            href={`mailto:${r.email}`}
                            aria-label={`Email ${r.fullName}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 text-[#F1F1F1] transition-colors hover:bg-[#F1F1F1] hover:text-[#111111]"
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {ticketReg && (
        <TicketModal
          reg={ticketReg}
          catalogEvents={tournaments}
          onClose={() => setTicketReg(null)}
        />
      )}
    </div>
  );
}
