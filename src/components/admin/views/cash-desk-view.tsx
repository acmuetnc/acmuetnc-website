"use client";

import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Banknote,
  CheckCircle2,
  Download,
  ExternalLink,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Ticket,
  Users,
} from "lucide-react";
import { UET_NEW_CAMPUS_LABEL } from "@/data/contact";
import type { ChapterEvent } from "@/data/events";
import { GAMATHON_ORIGIN } from "@/lib/domains";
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
  EYEBROW,
  EmptyState,
  ErrorNote,
  Field,
  INPUT,
  IconBtn,
  LinkBtn,
  PageHeader,
  SURFACE,
  SearchInput,
  SectionTitle,
  Toggle,
  cx,
  downloadCsv,
  formatStamp,
  timeAgo,
  useSlashFocus,
} from "../admin-ui";

const COLLECTOR_STORAGE_KEY = "acm-gamathon-cash-collector";

interface CashDeskViewProps {
  tournaments: ChapterEvent[];
  registrations: AdminRegistration[];
  accessToken: string;
  adminEmail: string;
  onCreated: (reg: AdminRegistration) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
  onOpenRegistrations: (gameId?: string) => void;
}

interface IssuedPassState {
  registration: AdminRegistration;
  emailSent: boolean;
  emailSkipped: boolean;
}

function buildPassWhatsAppHref(reg: AdminRegistration): string | null {
  let digits = reg.phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  const statusUrl = `${GAMATHON_ORIGIN}/status?code=${encodeURIComponent(reg.passCode)}`;
  const lines = [
    `Assalam-o-Alaikum ${reg.fullName}!`,
    `Your Gamathon 4.0 registration is CONFIRMED (Cash received: ${reg.feePkr > 0 ? formatPkr(reg.feePkr) : "Free"}).`,
    `Game: ${reg.eventName}${reg.trackLabel ? ` (${reg.trackLabel})` : ""}`,
    `Pass Code: ${reg.passCode}`,
    ...(reg.teamName ? [`Team: ${reg.teamName}`] : []),
    `Check pass & unlock your Gamathon 4.0 Photo Frame: ${statusUrl}`,
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function CashDeskView({
  tournaments,
  registrations,
  accessToken,
  adminEmail,
  onCreated,
  onNotify,
  onOpenRegistrations,
}: CashDeskViewProps) {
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

  // Right-hand cash ledger filter state
  const [ledgerQuery, setLedgerQuery] = useState("");
  const [ledgerGameId, setLedgerGameId] = useState<string>("ALL");
  const ledgerSearchRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  useSlashFocus(ledgerSearchRef);

  const activeTrack = useMemo(() => {
    if (!selectedEvent?.tracks?.length) return null;
    return (
      selectedEvent.tracks.find((t) => t.id === trackId) ??
      selectedEvent.tracks[0]
    );
  }, [selectedEvent, trackId]);

  const officialFeePkr = activeTrack
    ? activeTrack.feePkr
    : (selectedEvent?.feePkr ?? 0);

  const effectiveFeePkr = useMemo(() => {
    if (!customFeeEnabled) return officialFeePkr;
    const parsed = Number(customFeePkr);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : officialFeePkr;
  }, [customFeeEnabled, customFeePkr, officialFeePkr]);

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

  const handleSelectEvent = (ev: ChapterEvent) => {
    setSelectedEventId(ev.id);
    setTrackId(ev.tracks?.[0]?.id ?? "");
    setCustomFeeEnabled(false);
    setCustomFeePkr("");
    setFormError(null);
    const needed = Math.max(0, ev.minTeamSize - 1);
    setTeammates((prev) =>
      Array.from({ length: needed }, (_, idx) => prev[idx] ?? "")
    );
    if (!ev.interUniversity) {
      setUniversity(UET_NEW_CAMPUS_LABEL);
    }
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
      /* ignore storage errors */
    }
  };

  const handleSubmit = async (e: FormEvent) => {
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
        `Cash pass ${created.passCode} issued for ${created.fullName} · ${
          created.feePkr > 0 ? formatPkr(created.feePkr) : "Free"
        }${emailSkipped ? "" : emailSent ? " · email sent" : " · email failed"}`
      );
      resetParticipantFields(true);
    } catch {
      setFormError("Network error while saving cash registration. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* --------------------------- Derived Cash Ledger -------------------------- */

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

  const cashStats = useMemo(() => {
    let totalPkr = 0;
    let verifiedCount = 0;
    const byEvent = new Map<string, { count: number; pkr: number }>();

    for (const r of cashRegs) {
      if (r.paymentStatus === "PAYMENT_VERIFIED") {
        totalPkr += r.feePkr;
        verifiedCount += 1;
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
      verifiedCount,
      totalCount: cashRegs.length,
      sharePct:
        totalGamathonVerifiedPkr > 0
          ? Math.round((totalPkr / totalGamathonVerifiedPkr) * 100)
          : 0,
      byEvent,
    };
  }, [cashRegs, gamathonRegs]);

  const gameVerifiedCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of gamathonRegs) {
      if (r.paymentStatus === "PAYMENT_VERIFIED" || r.paymentStatus === "FREE_CONFIRMED") {
        map.set(r.eventId, (map.get(r.eventId) ?? 0) + 1);
      }
    }
    return map;
  }, [gamathonRegs]);

  const filteredLedger = useMemo(() => {
    const q = ledgerQuery.trim().toLowerCase();
    return cashRegs.filter((r) => {
      if (ledgerGameId !== "ALL" && r.eventId !== ledgerGameId) return false;
      return matchesQuery(r, q);
    });
  }, [cashRegs, ledgerGameId, ledgerQuery]);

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
    <div className="pb-28">
      <PageHeader
        title="Cash desk"
        meta={
          <span className="tabular-data">
            Gamathon 4.0 walk-in portal · {formatPkr(cashStats.totalPkr)} collected ·{" "}
            {cashStats.totalCount} cash {cashStats.totalCount === 1 ? "pass" : "passes"}
          </span>
        }
        actions={
          <>
            <Btn
              size="sm"
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => onOpenRegistrations(selectedEvent?.id)}
            >
              All registrations
            </Btn>
            <Btn
              size="sm"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={exportCashCsv}
              disabled={filteredLedger.length === 0}
            >
              Cash CSV
            </Btn>
          </>
        }
      />

      {/* Issued pass instant receipt banner */}
      {lastIssued && (
        <div className="mb-6 overflow-hidden rounded-[18px] border border-[#34d399]/40 bg-[#0f241d]">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#34d399]/18 text-[#34d399]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge color="#34d399" solid>
                    Cash verified
                  </Badge>
                  <CopyText
                    value={lastIssued.registration.passCode}
                    label="pass code"
                    className="font-mono text-sm font-bold text-[#FF6B1A]"
                  />
                  <span className="font-mono text-xs text-[#a7f3d0] tabular-data">
                    {lastIssued.registration.feePkr > 0
                      ? formatPkr(lastIssued.registration.feePkr)
                      : "Free"}
                  </span>
                </div>
                <p className="mt-1.5 text-base font-semibold text-[#F1F1F1]">
                  {lastIssued.registration.fullName}
                  <span className="font-normal text-[#a7f3d0]/80">
                    {" "}
                    · {lastIssued.registration.eventName}
                    {lastIssued.registration.trackLabel
                      ? ` (${lastIssued.registration.trackLabel})`
                      : ""}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-[#a7f3d0]/75">
                  {lastIssued.emailSkipped
                    ? "Saved to database without email — share via WhatsApp or print ticket below."
                    : lastIssued.emailSent
                      ? `Official verified pass emailed to ${lastIssued.registration.email}.`
                      : `Pass saved, but email delivery to ${lastIssued.registration.email} failed — share pass code directly.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Btn
                size="sm"
                tone="light"
                icon={<Printer className="h-3.5 w-3.5" />}
                onClick={() => setTicketReg(lastIssued.registration)}
              >
                Pass PNG / Print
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
                    WhatsApp pass
                  </LinkBtn>
                ) : null;
              })()}
              <Btn
                size="sm"
                tone="ghost"
                onClick={() => {
                  setLastIssued(null);
                  nameInputRef.current?.focus();
                }}
              >
                Dismiss
              </Btn>
            </div>
          </div>
        </div>
      )}

      {/* Main two-column workspace: Form left, Live Cash Ledger right */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.95fr)] xl:items-start">
        {/* ================= LEFT: MANUAL CASH REGISTRATION FORM ================= */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {/* 1. Game Selection */}
          <section className={cx(SURFACE, "p-5 sm:p-6")}>
            <SectionTitle
              aside={
                <span className={EYEBROW}>
                  {tournaments.length} brackets
                </span>
              }
            >
              1 · Select Game
            </SectionTitle>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tournaments.map((ev) => {
                const active = ev.id === selectedEvent?.id;
                const verified = gameVerifiedCounts.get(ev.id) ?? 0;
                const feeLabel = ev.feeIsTbd
                  ? "TBD"
                  : ev.feePkr === 0
                    ? "Free"
                    : formatPkr(ev.feePkr);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => handleSelectEvent(ev)}
                    className={cx(
                      "group relative flex cursor-pointer flex-col items-start rounded-[14px] border p-3 text-left transition-colors duration-200",
                      active
                        ? "border-[#FF6B1A] bg-[#FF6B1A]/12"
                        : "border-white/10 bg-[#111111] hover:border-white/28"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: ev.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[10.5px] font-semibold text-[#A3A3A3] tabular-data">
                        {feeLabel}
                      </span>
                    </div>
                    <span className="mt-2 line-clamp-1 text-sm font-semibold text-[#F1F1F1]">
                      {ev.shortName}
                    </span>
                    <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#787878] tabular-data">
                      {ev.teamMode} · {verified} in
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedEvent?.tracks && selectedEvent.tracks.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className={cx(EYEBROW, "mb-2")}>Select track</p>
                <div className="flex flex-wrap gap-2">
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
                          "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                          active
                            ? "border-[#FF6B1A] bg-[#FF6B1A] text-[#111111]"
                            : "border-white/20 text-[#D4D4D4] hover:border-white/45"
                        )}
                      >
                        <span>{tr.label}</span>
                        <span className="font-mono text-[11px] opacity-80 tabular-data">
                          {tr.feePkr === 0 ? "Free" : formatPkr(tr.feePkr)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 2. Participant & Squad Details */}
          <section className={cx(SURFACE, "p-5 sm:p-6")}>
            <SectionTitle
              aside={
                selectedEvent && (
                  <Badge color={selectedEvent.accentHex}>
                    {selectedEvent.teamMode === "solo"
                      ? "Solo"
                      : `${selectedEvent.teamMode} · ${selectedEvent.minTeamSize}${
                          selectedEvent.maxTeamSize > selectedEvent.minTeamSize
                            ? `–${selectedEvent.maxTeamSize}`
                            : ""
                        } players`}
                  </Badge>
                )
              }
            >
              2 · Participant Details
            </SectionTitle>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={
                  selectedEvent?.teamMode === "solo"
                    ? "Full name *"
                    : "Captain full name *"
                }
              >
                <input
                  ref={nameInputRef}
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ali Raza"
                  className={INPUT}
                />
              </Field>

              <Field label="Phone / WhatsApp *" hint="10+ digits">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className={INPUT}
                />
              </Field>

              <Field
                label={sendEmail ? "Email *" : "Email (optional)"}
                hint={sendEmail ? "receives verified pass" : "walk-in only"}
              >
                <input
                  type="email"
                  required={sendEmail}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@uet.edu.pk"
                  className={INPUT}
                />
              </Field>

              <Field
                label={
                  selectedEvent?.interUniversity
                    ? "Roll no (optional)"
                    : "UET NC Roll no *"
                }
                hint="e.g. 2024-CS-412"
              >
                <input
                  type="text"
                  required={!selectedEvent?.interUniversity}
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="2024-CS-412"
                  className={INPUT}
                />
              </Field>

              <Field
                label="University / Campus"
                hint={
                  selectedEvent?.interUniversity
                    ? "Inter-university open"
                    : "UET NC only"
                }
                className="sm:col-span-2"
              >
                <input
                  type="text"
                  value={
                    selectedEvent?.interUniversity
                      ? university
                      : UET_NEW_CAMPUS_LABEL
                  }
                  disabled={!selectedEvent?.interUniversity}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder={UET_NEW_CAMPUS_LABEL}
                  className={INPUT}
                />
              </Field>

              {selectedEvent && selectedEvent.teamMode !== "solo" && (
                <Field
                  label={
                    selectedEvent.teamMode === "squad"
                      ? "Squad / Team name *"
                      : "Team name (optional)"
                  }
                  className={selectedEvent.requiresGameTag ? "" : "sm:col-span-2"}
                >
                  <input
                    type="text"
                    required={selectedEvent.teamMode === "squad"}
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Shadow Squad"
                    className={INPUT}
                  />
                </Field>
              )}

              {selectedEvent?.requiresGameTag && (
                <Field
                  label={`${tagLabel} *`}
                  hint={numericUidOnly ? "8–12 digits only" : "in-game handle"}
                  className={
                    selectedEvent.teamMode === "solo" ? "sm:col-span-2" : ""
                  }
                >
                  <input
                    type="text"
                    required
                    inputMode={numericUidOnly ? "numeric" : "text"}
                    value={gameTag}
                    onChange={(e) => setGameTag(e.target.value)}
                    placeholder={
                      selectedEvent.gameTagPlaceholder ||
                      (numericUidOnly ? "5123456789" : "In-game tag")
                    }
                    className={INPUT}
                  />
                </Field>
              )}
            </div>

            {/* Dynamic Teammates for Duo / Squad games */}
            {selectedEvent && selectedEvent.teamMode !== "solo" && maxTeammates > 0 && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className={EYEBROW}>
                    <Users className="mr-1.5 inline h-3 w-3" aria-hidden="true" />
                    Teammates ({requiredTeammates} required
                    {maxTeammates > requiredTeammates
                      ? `, up to ${maxTeammates}`
                      : ""}
                    )
                  </span>
                  {teammateSlots.length < maxTeammates && (
                    <button
                      type="button"
                      onClick={() =>
                        setTeammates([...teammateSlots, ""])
                      }
                      className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#FF6B1A] hover:underline"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" /> Add sub / player
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {teammateSlots.map((val, idx) => (
                    <Field
                      key={idx}
                      label={`Player ${idx + 2}${
                        idx < requiredTeammates ? " *" : " (optional)"
                      }`}
                      hint={numericUidOnly ? `${tagLabel} (8–12 digits)` : undefined}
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
                          numericUidOnly
                            ? "e.g. 5123456789"
                            : `Teammate ${idx + 2} name`
                        }
                        className={INPUT}
                      />
                    </Field>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <Toggle
                checked={sendEmail}
                onChange={setSendEmail}
                label="Email official verified pass immediately"
                hint="Sends the verified ticket, WhatsApp group link & Gamathon 4.0 Photo Frame unlock"
                accent="#34d399"
              />
            </div>
          </section>

          {/* 3. Cash Collection Details */}
          <section className={cx(SURFACE, "p-5 sm:p-6")}>
            <SectionTitle
              aside={
                <span className="font-mono text-sm font-bold text-[#34d399] tabular-data">
                  {effectiveFeePkr > 0 ? formatPkr(effectiveFeePkr) : "Free (PKR 0)"}
                </span>
              }
            >
              3 · Cash Receipt
            </SectionTitle>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Paper receipt / slip # (optional)"
                hint="auto-generated if blank"
              >
                <input
                  type="text"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  placeholder="e.g. 042 or BOOK-1-042"
                  className={INPUT}
                />
              </Field>

              <Field label="Collected by (desk officer)" hint="remembered on this device">
                <input
                  type="text"
                  value={collectedBy}
                  onChange={(e) => handleCollectorChange(e.target.value)}
                  placeholder={adminEmail}
                  className={INPUT}
                />
              </Field>

              <div className="sm:col-span-2">
                <Toggle
                  checked={customFeeEnabled}
                  onChange={(next) => {
                    setCustomFeeEnabled(next);
                    if (next && !customFeePkr) setCustomFeePkr(String(officialFeePkr));
                  }}
                  label="Override cash amount (discount / bundle / comped)"
                  hint={`Standard fee for ${selectedEvent?.shortName ?? "selected game"} is ${formatPkr(officialFeePkr)}`}
                  accent="#FF6B1A"
                />
              </div>

              {customFeeEnabled && (
                <Field label="Cash collected (PKR)" hint="0 = Free / Comped" className="sm:col-span-2">
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    step={50}
                    value={customFeePkr}
                    onChange={(e) => setCustomFeePkr(e.target.value)}
                    className={INPUT}
                  />
                </Field>
              )}

              <Field label="Desk note (optional)" className="sm:col-span-2">
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="e.g. Paid cash at CS Lobby Desk #1"
                  className={INPUT}
                />
              </Field>
            </div>

            {formError && (
              <div className="mt-4">
                <ErrorNote>{formError}</ErrorNote>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
              <Btn
                tone="ghost"
                size="sm"
                icon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => resetParticipantFields(true)}
                disabled={submitting}
              >
                Clear form
              </Btn>

              <Btn
                type="submit"
                tone="primary"
                busy={submitting}
                disabled={!selectedEvent}
                icon={<Banknote className="h-4 w-4" />}
              >
                {effectiveFeePkr > 0
                  ? `Collect ${formatPkr(effectiveFeePkr)} & Issue Pass`
                  : "Issue Free Walk-in Pass"}
              </Btn>
            </div>
          </section>
        </form>

        {/* ================= RIGHT: LIVE CASH LEDGER ================= */}
        <aside className="space-y-4 xl:sticky xl:top-6">
          {/* Cash KPI Strip */}
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-[18px] border border-white/12 bg-white/10">
            <div className="bg-[#181818] p-4">
              <p className={EYEBROW}>Cash collected</p>
              <p className="mt-1.5 font-founders text-[30px] font-semibold leading-none text-[#34d399] tabular-data sm:text-[34px]">
                {formatPkr(cashStats.totalPkr)}
              </p>
            </div>
            <div className="bg-[#181818] p-4">
              <p className={EYEBROW}>Cash passes</p>
              <p className="mt-1.5 font-founders text-[30px] font-semibold leading-none text-[#F1F1F1] tabular-data sm:text-[34px]">
                {cashStats.totalCount}
              </p>
            </div>
            <div className="bg-[#181818] p-4">
              <p className={EYEBROW}>Cash share</p>
              <p className="mt-1.5 font-founders text-[30px] font-semibold leading-none text-[#FF6B1A] tabular-data sm:text-[34px]">
                {cashStats.sharePct}%
              </p>
            </div>
          </div>

          {/* Ledger Card */}
          <div className={cx(SURFACE, "overflow-hidden")}>
            <div className="border-b border-white/10 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-[#34d399]" aria-hidden="true" />
                  <h2 className="font-founders text-[24px] font-semibold uppercase leading-none text-[#F1F1F1]">
                    Cash Ledger
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#787878] tabular-data">
                  {filteredLedger.length} shown
                </span>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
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
                  <option value="ALL">All games</option>
                  {tournaments.map((t) => {
                    const stats = cashStats.byEvent.get(t.id);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.shortName} ({stats?.count ?? 0})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="max-h-[640px] divide-y divide-white/[0.08] overflow-y-auto">
              {filteredLedger.length === 0 ? (
                <EmptyState
                  title="No cash entries"
                  body={
                    cashRegs.length === 0
                      ? "Walk-in cash registrations you issue on the left appear here immediately."
                      : "No cash passes match that search or game filter."
                  }
                />
              ) : (
                filteredLedger.map((r) => {
                  const wa = buildPassWhatsAppHref(r);
                  return (
                    <div
                      key={r.passCode}
                      className="flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:px-5"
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
                          <span className="font-mono text-[10.5px] text-[#787878]">
                            {timeAgo(r.submittedAt)}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm font-medium text-[#F1F1F1]">
                          {r.fullName}
                          {r.teamName ? (
                            <span className="text-[#A3A3A3]"> · {r.teamName}</span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#8a8a8a]">
                          {r.eventName}
                          {r.trackLabel ? ` (${r.trackLabel})` : ""}
                          {r.rollNumber ? ` · ${r.rollNumber}` : ""}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10.5px] text-[#6e6e6e]">
                          {r.paymentTid && <span>{r.paymentTid}</span>}
                          {r.paymentSender && (
                            <span className="truncate">{r.paymentSender}</span>
                          )}
                          <span title={formatStamp(r.submittedAt)}>
                            {formatStamp(r.submittedAt)}
                          </span>
                        </div>
                        {r.adminNotes && (
                          <p className="mt-1 text-xs text-[#A3A3A3]">
                            Note: {r.adminNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <IconBtn
                          label={`Open pass ticket for ${r.passCode}`}
                          onClick={() => setTicketReg(r)}
                          className="h-8 w-8"
                        >
                          <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconBtn>
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Send pass to ${r.fullName} on WhatsApp`}
                            title="Send pass on WhatsApp"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(241,241,241,0.25)] text-[#F1F1F1] transition-colors hover:border-[#34d399] hover:bg-[#34d399] hover:text-[#0b1f17]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                        {r.email && (
                          <a
                            href={`mailto:${r.email}`}
                            aria-label={`Email ${r.fullName}`}
                            title={r.email}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(241,241,241,0.25)] text-[#F1F1F1] transition-colors hover:bg-[#F1F1F1] hover:text-[#111111]"
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      </div>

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
