"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Banknote,
  Check,
  Download,
  ExternalLink,
  ImageOff,
  Mail,
  MessageCircle,
  Phone,
  Ticket,
  X,
} from "lucide-react";
import { formatPkr } from "@/lib/utils";
import { extractCouponCodeFromNotes } from "@/lib/gamathon-config-types";
import {
  DeclineModal,
  ProofModal,
  TicketModal,
  type DeclineModalState,
  type ProofModalState,
} from "../admin-modals";
import {
  CATALOG_PROGRAM_IDS,
  getBracketMeta,
  getProgramMeta,
  type BracketMeta,
} from "../event-programs";
import {
  DISCOUNT_TYPE_META,
  PAYMENT_METHOD_META,
  STATUS_FILTERS,
  STATUS_META,
  isCashRegistration,
  matchesQuery,
  tally,
  type AdminRegistration,
  type RegistrationNav,
  type StatusFilter,
} from "../admin-types";
import {
  Badge,
  Btn,
  CopyText,
  EYEBROW,
  EmptyState,
  ErrorNote,
  IconBtn,
  Kbd,
  LinkBtn,
  MobileSheet,
  PageHeader,
  SearchInput,
  Segmented,
  Spinner,
  cx,
  downloadCsv,
  formatStamp,
  isTypingTarget,
  timeAgo,
  useSlashFocus,
} from "../admin-ui";
import type { ChapterEvent } from "@/data/events";

export interface RegistrationsViewProps {
  registrations: AdminRegistration[];
  loading: boolean;
  error: string | null;
  catalogBrackets: BracketMeta[];
  catalogEvents: ChapterEvent[];
  initial: RegistrationNav;
  accessToken: string;
  busyPassCode: string | null;
  onReview: (
    reg: AdminRegistration,
    decision: "verify" | "decline",
    note?: string
  ) => Promise<boolean>;
  onOpenCashDesk?: () => void;
  canReviewPayments?: boolean;
  canViewProofs?: boolean;
  sponsoredOnly?: boolean;
}

type ProofCache = Record<string, { url: string | null; error: string | null }>;

const isReviewable = (r: AdminRegistration) =>
  r.feePkr > 0 && r.paymentStatus !== "FREE_CONFIRMED";

function whatsappHref(phone: string): string | null {
  let digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

export function RegistrationsView({
  registrations,
  loading,
  error,
  catalogBrackets,
  catalogEvents,
  initial,
  accessToken,
  busyPassCode,
  onReview,
  onOpenCashDesk,
  canReviewPayments = true,
  canViewProofs = true,
  sponsoredOnly = false,
}: RegistrationsViewProps) {
  const [programChoice, setProgramChoice] = useState<string | null>(initial.program ?? null);
  const [bracketId, setBracketId] = useState<string>(initial.bracket ?? "ALL");
  const [status, setStatus] = useState<StatusFilter>(
    initial.status ??
      (!sponsoredOnly &&
      registrations.some((r) => r.paymentStatus === "PROOF_SUBMITTED_PENDING_VERIFY")
        ? "PROOF_SUBMITTED_PENDING_VERIFY"
        : "ALL")
  );
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [proofs, setProofs] = useState<ProofCache>({});
  const [proofModal, setProofModal] = useState<ProofModalState | null>(null);
  const [ticketReg, setTicketReg] = useState<AdminRegistration | null>(null);
  const [declineModal, setDeclineModal] = useState<DeclineModalState | null>(null);
  const [copiedEmails, setCopiedEmails] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useSlashFocus(searchRef);

  /* ------------------------------ Derived data ----------------------------- */

  const programs = useMemo(() => {
    const ids = [...CATALOG_PROGRAM_IDS];
    for (const r of registrations) if (!ids.includes(r.category)) ids.push(r.category);
    return ids
      .map((id) => {
        const t = tally(registrations.filter((r) => r.category === id));
        return { meta: getProgramMeta(id), total: t.total, pending: t.pending };
      })
      .filter((p, i) => p.total > 0 || i === 0);
  }, [registrations]);

  const activeProgramId =
    programChoice ?? programs.find((p) => p.total > 0)?.meta.id ?? programs[0]?.meta.id ?? "ALL";
  const activeProgram = activeProgramId === "ALL" ? null : getProgramMeta(activeProgramId);

  const programRegs = useMemo(
    () =>
      activeProgramId === "ALL"
        ? registrations
        : registrations.filter((r) => r.category === activeProgramId),
    [registrations, activeProgramId]
  );

  const brackets = useMemo(() => {
    const map = new Map<string, { meta: BracketMeta; regs: AdminRegistration[] }>();
    for (const b of catalogBrackets) {
      if (activeProgramId === "ALL" || b.programId === activeProgramId) {
        map.set(b.id, { meta: b, regs: [] });
      }
    }
    for (const r of programRegs) {
      const entry = map.get(r.eventId) ?? { meta: getBracketMeta(r), regs: [] };
      entry.regs.push(r);
      map.set(r.eventId, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => a.meta.order - b.meta.order || a.meta.name.localeCompare(b.meta.name))
      .map((e) => ({ meta: e.meta, t: tally(e.regs) }));
  }, [activeProgramId, programRegs, catalogBrackets]);

  const activeBracketId = brackets.some((b) => b.meta.id === bracketId) ? bracketId : "ALL";

  const scopeRegs = useMemo(
    () =>
      activeBracketId === "ALL"
        ? programRegs
        : programRegs.filter((r) => r.eventId === activeBracketId),
    [programRegs, activeBracketId]
  );

  const q = query.trim().toLowerCase();
  const searched = useMemo(() => scopeRegs.filter((r) => matchesQuery(r, q)), [scopeRegs, q]);
  const counts = useMemo(() => tally(searched), [searched]);
  const scopeTally = useMemo(() => tally(scopeRegs), [scopeRegs]);

  const visible = useMemo(() => {
    const list =
      status === "ALL" ? [...searched] : searched.filter((r) => r.paymentStatus === status);
    // The review queue runs oldest-first (first come, first served); everything else newest-first.
    const dir = status === "PROOF_SUBMITTED_PENDING_VERIFY" ? 1 : -1;
    return list.sort(
      (a, b) => dir * (new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime())
    );
  }, [searched, status]);

  const countFor = (v: StatusFilter) =>
    v === "ALL"
      ? counts.total
      : v === "PROOF_SUBMITTED_PENDING_VERIFY"
        ? counts.pending
        : v === "PAYMENT_VERIFIED"
          ? counts.verified
          : v === "FREE_CONFIRMED"
            ? counts.free
            : counts.declined;

  const selectedReg = useMemo(
    () => registrations.find((r) => r.passCode === selected) ?? null,
    [registrations, selected]
  );

  /* ------------------------------ Proof images ----------------------------- */

  const loadProof = useCallback(
    async (passCode: string) => {
      try {
        const res = await fetch(
          `/api/admin/registrations/${encodeURIComponent(passCode)}/proof`,
          { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
        );
        const data = await res.json();
        setProofs((p) => ({
          ...p,
          [passCode]: res.ok
            ? { url: data.signedUrl, error: null }
            : { url: null, error: data.error || "Receipt unavailable." },
        }));
      } catch {
        setProofs((p) => ({ ...p, [passCode]: { url: null, error: "Network error." } }));
      }
    },
    [accessToken]
  );

  // Load the selected receipt, and quietly prefetch the next one in the queue.
  useEffect(() => {
    if (!canViewProofs || !selectedReg) return;
    const idx = visible.findIndex((r) => r.passCode === selectedReg.passCode);
    const targets = [selectedReg, visible[idx + 1]].filter(
      (r): r is AdminRegistration => Boolean(r?.hasProof) && !(r!.passCode in proofs)
    );
    if (targets.length === 0) return;
    const raf = requestAnimationFrame(() => {
      for (const r of targets) void loadProof(r.passCode);
    });
    return () => cancelAnimationFrame(raf);
  }, [canViewProofs, selectedReg, visible, proofs, loadProof]);

  /* -------------------------------- Actions -------------------------------- */

  const select = useCallback((passCode: string | null) => {
    setSelected(passCode);
    if (passCode) {
      setSheetOpen(true);
      requestAnimationFrame(() => {
        listRef.current
          ?.querySelector<HTMLElement>(`[data-pass="${passCode}"]`)
          ?.scrollIntoView({ block: "nearest" });
      });
    }
  }, []);

  const neighbourOf = useCallback(
    (passCode: string) => {
      const idx = visible.findIndex((r) => r.passCode === passCode);
      return visible[idx + 1]?.passCode ?? visible[idx - 1]?.passCode ?? null;
    },
    [visible]
  );

  const verify = useCallback(
    async (reg: AdminRegistration) => {
      const next = neighbourOf(reg.passCode);
      const ok = await onReview(reg, "verify");
      if (ok && selected === reg.passCode && status !== "ALL") select(next);
    },
    [neighbourOf, onReview, select, selected, status]
  );

  const confirmDecline = async () => {
    if (!declineModal) return;
    const reg = declineModal.reg;
    const next = neighbourOf(reg.passCode);
    const ok = await onReview(reg, "decline", declineModal.note);
    if (ok) {
      setDeclineModal(null);
      if (selected === reg.passCode && status !== "ALL") select(next);
    }
  };

  // Keyboard: j/k move · v verify · x decline · t ticket · esc close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (declineModal || ticketReg || proofModal) return;
      const key = e.key.toLowerCase();
      const idx = selected ? visible.findIndex((r) => r.passCode === selected) : -1;
      if (key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        const n = visible[Math.min(visible.length - 1, idx + 1)];
        if (n) select(n.passCode);
      } else if (key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        const n = visible[Math.max(0, idx - 1)];
        if (n) select(n.passCode);
      } else if (e.key === "Escape") {
        setSelected(null);
        setSheetOpen(false);
      } else if (selectedReg) {
        if (
          canReviewPayments &&
          key === "v" &&
          isReviewable(selectedReg) &&
          selectedReg.paymentStatus !== "PAYMENT_VERIFIED"
        ) {
          e.preventDefault();
          void verify(selectedReg);
        } else if (
          canReviewPayments &&
          key === "x" &&
          isReviewable(selectedReg) &&
          selectedReg.paymentStatus !== "PAYMENT_REJECTED"
        ) {
          e.preventDefault();
          setDeclineModal({ reg: selectedReg, note: "" });
        } else if (key === "t") {
          e.preventDefault();
          setTicketReg(selectedReg);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    canReviewPayments,
    visible,
    selected,
    selectedReg,
    select,
    verify,
    declineModal,
    ticketReg,
    proofModal,
  ]);

  const exportCsv = () => {
    const rows = sponsoredOnly
      ? [
          [
            "Pass code", "Status", "Event", "Game", "Track", "Name", "Email", "Phone",
            "University", "Roll no", "Team", "Teammates", "IGN/UID", "Fee PKR", "Submitted",
          ],
          ...visible.map((r) => [
            r.passCode,
            STATUS_META[r.paymentStatus].label,
            getProgramMeta(r.category).label,
            r.eventName,
            r.trackLabel,
            r.fullName,
            r.email,
            r.phone,
            r.university,
            r.rollNumber,
            r.teamName,
            r.teammates.join(" | "),
            r.gameTag,
            r.feePkr,
            formatStamp(r.submittedAt),
          ]),
        ]
      : [
          [
            "Pass code", "Status", "Source", "Payment method", "Event", "Game", "Track", "Name", "Email", "Phone",
            "University", "Roll no", "Team", "Teammates", "IGN/UID", "Original PKR", "Discount PKR", "Discount type", "Coupon", "Fee PKR", "TID",
            "Sender", "Submitted", "Created by", "Reviewed by", "Note",
          ],
          ...visible.map((r) => [
            r.passCode,
            STATUS_META[r.paymentStatus].label,
            r.registrationSource ?? (isCashRegistration(r) ? "ADMIN_MANUAL" : "ONLINE"),
            r.paymentMethod ?? (r.feePkr === 0 ? "FREE" : isCashRegistration(r) ? "CASH" : "ONLINE_TRANSFER"),
            getProgramMeta(r.category).label,
            r.eventName,
            r.trackLabel,
            r.fullName,
            r.email,
            r.phone,
            r.university,
            r.rollNumber,
            r.teamName,
            r.teammates.join(" | "),
            r.gameTag,
            r.originalFeePkr ?? r.feePkr,
            r.discountPkr ?? 0,
            r.discountType ?? "NONE",
            r.couponCode ?? extractCouponCodeFromNotes(r.adminNotes) ?? "",
            r.feePkr,
            r.paymentTid,
            r.paymentSender,
            formatStamp(r.submittedAt),
            r.createdBy ?? "",
            r.verifiedBy,
            r.adminNotes,
          ]),
        ];
    const bracketName = brackets.find((b) => b.meta.id === activeBracketId)?.meta.name ?? "";
    const scope = [activeProgram?.shortLabel ?? "all", activeBracketId === "ALL" ? "" : bracketName]
      .filter(Boolean)
      .join("-")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    downloadCsv(`registrations-${scope}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText(
        Array.from(new Set(visible.map((r) => r.email).filter(Boolean))).join(", ")
      );
      setCopiedEmails(true);
      setTimeout(() => setCopiedEmails(false), 1500);
    } catch {
      /* ignore */
    }
  };

  /* --------------------------------- Render -------------------------------- */

  const detail = selectedReg ? (
    <RegistrationDetail
      reg={selectedReg}
      proof={proofs[selectedReg.passCode]}
      busy={busyPassCode === selectedReg.passCode}
      canReviewPayments={canReviewPayments}
      canViewProofs={canViewProofs}
      sponsoredOnly={sponsoredOnly}
      onClose={() => {
        setSelected(null);
        setSheetOpen(false);
      }}
      onVerify={() => void verify(selectedReg)}
      onDecline={() => setDeclineModal({ reg: selectedReg, note: "" })}
      onTicket={() => setTicketReg(selectedReg)}
      onZoomProof={(url) =>
        setProofModal({
          passCode: selectedReg.passCode,
          fullName: selectedReg.fullName,
          tid: selectedReg.paymentTid,
          url,
          loading: false,
          error: null,
        })
      }
    />
  ) : null;

  return (
    <div>
      <PageHeader
        title={sponsoredOnly ? "Sponsored games" : "Registrations"}
        meta={
          sponsoredOnly ? (
            <span className="inline-flex flex-wrap items-center gap-2 tabular-data">
              <Badge color="#C9A3FF">Sponsor portal</Badge>
              <span>
                {scopeTally.total} {scopeTally.total === 1 ? "player" : "players"} across{" "}
                {brackets.length} sponsored {brackets.length === 1 ? "bracket" : "brackets"}
              </span>
            </span>
          ) : (
            <span className="tabular-data">
              {scopeTally.total} total · {scopeTally.pending} to review ·{" "}
              {formatPkr(scopeTally.revenuePkr)} verified
            </span>
          )
        }
        actions={
          <>
            {onOpenCashDesk && (
              <Btn size="sm" tone="primary" icon={<Banknote className="h-3.5 w-3.5" />} onClick={onOpenCashDesk}>
                Cash desk
              </Btn>
            )}
            <Btn size="sm" icon={copiedEmails ? <Check className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />} onClick={() => void copyEmails()} disabled={visible.length === 0}>
              {copiedEmails ? "Copied" : "Emails"}
            </Btn>
            <Btn size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={exportCsv} disabled={visible.length === 0}>
              CSV
            </Btn>
          </>
        }
      />

      {/* Filters */}
      <div className="sticky top-14 z-20 -mx-5 space-y-2.5 border-b border-white/10 bg-[#111111]/90 px-5 pb-3 pt-2 backdrop-blur-[7px] md:-mx-8 md:px-8 lg:top-[3px] lg:-mx-10 lg:px-10">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <SearchInput
            ref={searchRef}
            value={query}
            onChange={setQuery}
            placeholder="Name, pass code, TID, phone, team…"
            className="md:max-w-sm md:flex-1"
          />
          {programs.length > 1 && (
            <Segmented
              label="Event"
              value={activeProgramId}
              onChange={(v) => {
                setProgramChoice(v);
                setBracketId("ALL");
              }}
              options={[
                { value: "ALL", label: "All events", count: registrations.length },
                ...programs.map((p) => ({ value: p.meta.id, label: p.meta.shortLabel, count: p.total })),
              ]}
            />
          )}
        </div>
        {brackets.length > 1 && (
          <Segmented
            label={activeProgram?.subLabel ?? "Categories"}
            value={activeBracketId}
            onChange={setBracketId}
            options={[
              { value: "ALL", label: `All ${activeProgram?.subLabel.toLowerCase() ?? ""}`.trim(), count: programRegs.length },
              ...brackets.map((b) => ({
                value: b.meta.id,
                label: b.meta.name,
                count: b.t.total,
                dot: b.meta.accent,
              })),
            ]}
          />
        )}
        <Segmented
          label="Status"
          value={status}
          onChange={setStatus}
          options={STATUS_FILTERS.map(([value, label]) => ({
            value,
            label,
            count: countFor(value),
            dot: value === "ALL" ? undefined : STATUS_META[value].color,
          }))}
        />
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 pb-28 pt-2 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
        {/* List */}
        <div ref={listRef} className="min-w-0">
          {loading && registrations.length === 0 ? (
            <Spinner label="Loading registrations" />
          ) : visible.length === 0 ? (
            <EmptyState
              title={
                status === "PROOF_SUBMITTED_PENDING_VERIFY" && !q
                  ? "All caught up"
                  : scopeRegs.length === 0
                    ? "No registrations"
                    : "Nothing matches"
              }
              action={
                (q || status !== "ALL") && scopeRegs.length > 0 ? (
                  <Btn
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setStatus("ALL");
                    }}
                  >
                    Show all
                  </Btn>
                ) : undefined
              }
            />
          ) : (
            <ul>
              {visible.map((r) => (
                <RegistrationListRow
                  key={r.passCode}
                  reg={r}
                  active={r.passCode === selected}
                  showGame={activeBracketId === "ALL"}
                  busy={busyPassCode === r.passCode}
                  canReviewPayments={canReviewPayments}
                  onSelect={() => select(r.passCode)}
                  onVerify={() => void verify(r)}
                  onDecline={() => setDeclineModal({ reg: r, note: "" })}
                />
              ))}
            </ul>
          )}

          {visible.length > 0 && (
            <p className="mt-5 hidden items-center gap-3 font-mono text-[10.5px] text-[#5f5f5f] lg:flex">
              <span className="inline-flex items-center gap-1"><Kbd>J</Kbd><Kbd>K</Kbd> move</span>
              {canReviewPayments && (
                <>
                  <span className="inline-flex items-center gap-1"><Kbd>V</Kbd> verify</span>
                  <span className="inline-flex items-center gap-1"><Kbd>X</Kbd> decline</span>
                </>
              )}
              <span className="inline-flex items-center gap-1"><Kbd>T</Kbd> ticket</span>
              <span className="inline-flex items-center gap-1"><Kbd>/</Kbd> search</span>
            </p>
          )}
        </div>

        {/* Detail — sticky pane on wide screens */}
        <aside className="hidden xl:block">
          <div
            data-lenis-prevent
            className="sticky top-[140px] max-h-[calc(100vh-160px)] overflow-y-auto rounded-[18px] border border-[rgba(241,241,241,0.12)] bg-[#161616]"
          >
            {detail ?? (
              <div className="flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
                <p className="font-founders text-[34px] font-semibold uppercase leading-none text-[#F1F1F1]/60">
                  Pick a row
                </p>
                <p className="mt-3 text-xs text-[#5f5f5f]">
                  or press <Kbd>J</Kbd> to start
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>

      <MobileSheet
        open={sheetOpen && Boolean(detail)}
        onClose={() => setSheetOpen(false)}
        label="Registration details"
      >
        {detail}
      </MobileSheet>

      {proofModal && <ProofModal state={proofModal} onClose={() => setProofModal(null)} />}
      {ticketReg && (
        <TicketModal reg={ticketReg} catalogEvents={catalogEvents} onClose={() => setTicketReg(null)} />
      )}
      {declineModal && (
        <DeclineModal
          state={declineModal}
          busy={busyPassCode === declineModal.reg.passCode}
          onChangeNote={(note) => setDeclineModal((p) => (p ? { ...p, note } : null))}
          onCancel={() => setDeclineModal(null)}
          onConfirm={() => void confirmDecline()}
        />
      )}
    </div>
  );
}

/* --------------------------------- List row -------------------------------- */

function RegistrationListRow({
  reg,
  active,
  showGame,
  busy,
  canReviewPayments,
  onSelect,
  onVerify,
  onDecline,
}: {
  reg: AdminRegistration;
  active: boolean;
  showGame: boolean;
  busy: boolean;
  canReviewPayments: boolean;
  onSelect: () => void;
  onVerify: () => void;
  onDecline: () => void;
}) {
  const bracket = getBracketMeta(reg);
  const meta = STATUS_META[reg.paymentStatus];
  const pending = reg.paymentStatus === "PROOF_SUBMITTED_PENDING_VERIFY";

  return (
    <li
      data-pass={reg.passCode}
      className={cx(
        "group relative flex cursor-pointer items-center gap-3 border-b border-white/[0.07] py-3 pl-4 pr-2 transition-colors sm:gap-4",
        active ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
      )}
      onClick={onSelect}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-2 left-0 w-[3px] rounded-full"
        style={{ backgroundColor: active ? "#F1F1F1" : pending ? "#FF6B1A" : "transparent" }}
      />

      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <span className="truncate font-neue text-[15px] font-medium text-[#F1F1F1]">
            {reg.fullName}
          </span>
          {reg.teamName && (
            <span className="hidden truncate text-xs text-[#787878] sm:inline">· {reg.teamName}</span>
          )}
        </p>
        <p className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-[#787878]">
          <span className="text-[#FF8A47]">{reg.passCode}</span>
          {showGame && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: bracket.accent }} aria-hidden="true" />
              <span className="truncate">{bracket.name}</span>
            </span>
          )}
          <span className="hidden truncate md:inline">{reg.university}</span>
        </p>
      </div>

      <span className="hidden w-[84px] text-right font-mono text-xs text-[#D4D4D4] tabular-data sm:block">
        {reg.feePkr === 0 ? "Free" : formatPkr(reg.feePkr).replace("PKR ", "₨ ")}
      </span>

      <span className="hidden w-[92px] md:block">
        <Badge color={meta.color}>{meta.label}</Badge>
      </span>

      <span className="w-8 text-right font-mono text-[11px] text-[#5f5f5f] tabular-data">
        {timeAgo(reg.submittedAt)}
      </span>

      {/* Inline quick review for the queue */}
      <span className="flex w-[78px] justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
        {canReviewPayments && pending ? (
          <>
            <IconBtn label={`Verify ${reg.passCode}`} tone="success" disabled={busy} onClick={onVerify} className="h-8 w-8">
              <Check className="h-4 w-4" aria-hidden="true" />
            </IconBtn>
            <IconBtn label={`Decline ${reg.passCode}`} tone="danger" disabled={busy} onClick={onDecline} className="h-8 w-8">
              <X className="h-4 w-4" aria-hidden="true" />
            </IconBtn>
          </>
        ) : (
          <span className="md:hidden">
            <span className="block h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} aria-label={meta.label} />
          </span>
        )}
      </span>
    </li>
  );
}

/* ------------------------------- Detail panel ------------------------------ */

function RegistrationDetail({
  reg,
  proof,
  busy,
  canReviewPayments,
  canViewProofs,
  sponsoredOnly,
  onClose,
  onVerify,
  onDecline,
  onTicket,
  onZoomProof,
}: {
  reg: AdminRegistration;
  proof?: { url: string | null; error: string | null };
  busy: boolean;
  canReviewPayments: boolean;
  canViewProofs: boolean;
  sponsoredOnly: boolean;
  onClose: () => void;
  onVerify: () => void;
  onDecline: () => void;
  onTicket: () => void;
  onZoomProof: (url: string) => void;
}) {
  const meta = STATUS_META[reg.paymentStatus];
  const bracket = getBracketMeta(reg);
  const program = getProgramMeta(reg.category);
  const reviewable = canReviewPayments && isReviewable(reg);
  const cash = !sponsoredOnly && isCashRegistration(reg);
  const couponCode = sponsoredOnly
    ? null
    : (reg.couponCode ?? extractCouponCodeFromNotes(reg.adminNotes));
  const method =
    reg.paymentMethod ??
    (reg.feePkr === 0 ? (cash ? "COMPED" : "FREE") : cash ? "CASH" : "ONLINE_TRANSFER");
  const methodMeta = PAYMENT_METHOD_META[method];
  const sourceLabel =
    (reg.registrationSource ?? (cash ? "ADMIN_MANUAL" : "ONLINE")) === "ADMIN_MANUAL"
      ? "Admin manual"
      : "Online form";
  const discountPkr = sponsoredOnly ? 0 : (reg.discountPkr ?? 0);
  const originalFeePkr = reg.originalFeePkr ?? reg.feePkr + discountPkr;
  const discountLabel =
    discountPkr > 0
      ? `-${formatPkr(discountPkr)} (${DISCOUNT_TYPE_META[reg.discountType ?? (couponCode ? "COUPON" : "MANUAL_OVERRIDE")]})`
      : null;
  const wa = whatsappHref(reg.phone);

  const facts: [string, ReactNode][] = [
    [
      "Fee",
      discountPkr > 0 ? (
        <span className="inline-flex items-baseline gap-1.5 tabular-data">
          <span>{reg.feePkr === 0 ? "Free" : formatPkr(reg.feePkr)}</span>
          <span className="font-mono text-xs text-[#787878] line-through">
            {formatPkr(originalFeePkr)}
          </span>
        </span>
      ) : reg.feePkr === 0 ? (
        "Free"
      ) : (
        formatPkr(reg.feePkr)
      ),
    ],
    ...(!sponsoredOnly
      ? ([["Channel", `${sourceLabel} · ${methodMeta.label}`]] as [string, ReactNode][])
      : []),
    ...(discountLabel ? ([["Discount", discountLabel]] as [string, ReactNode][]) : []),
    ...(!sponsoredOnly && reg.feePkr > 0
      ? ([
          ["TID", reg.paymentTid ? <CopyText key="tid" value={reg.paymentTid} label="TID" className="font-mono" /> : "—"],
          ["Sender", reg.paymentSender || "—"],
        ] as [string, ReactNode][])
      : []),
    ["University", reg.university || "—"],
    ["Roll no", reg.rollNumber || "—"],
    ...(reg.gameTag ? ([["IGN / UID", <CopyText key="ign" value={reg.gameTag} label="IGN" />]] as [string, ReactNode][]) : []),
    ["Submitted", formatStamp(reg.submittedAt)],
  ];

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge color={meta.color}>{meta.label}</Badge>
            {!sponsoredOnly && <Badge color={methodMeta.color}>{methodMeta.label}</Badge>}
            {couponCode && <Badge color="#C9A3FF">{couponCode}</Badge>}
            {discountPkr > 0 && !couponCode && (
              <Badge color="#F59E0B">-{formatPkr(discountPkr)}</Badge>
            )}
            <CopyText value={reg.passCode} label="pass code" className="font-mono text-sm font-bold text-[#FF6B1A]" />
          </div>
          <IconBtn label="Close" tone="ghost" onClick={onClose} className="h-8 w-8">
            <X className="h-4 w-4" aria-hidden="true" />
          </IconBtn>
        </div>

        <h2 className="mt-4 font-founders text-[38px] font-semibold uppercase leading-[0.86] tracking-[-0.01em] text-[#F1F1F1]">
          {reg.fullName}
        </h2>
        <p className="mt-2 flex items-center gap-2 text-sm text-[#A3A3A3]">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: bracket.accent }} aria-hidden="true" />
          {reg.eventName}
          {reg.trackLabel ? ` · ${reg.trackLabel}` : ""}
        </p>

        {/* Contact */}
        <div className="mt-5 flex flex-wrap gap-2">
          {reg.email && (
            <LinkBtn href={`mailto:${reg.email}`} size="sm" external={false} icon={<Mail className="h-3.5 w-3.5" />}>
              Email
            </LinkBtn>
          )}
          <LinkBtn href={`tel:${reg.phone}`} size="sm" external={false} icon={<Phone className="h-3.5 w-3.5" />}>
            Call
          </LinkBtn>
          {wa && (
            <LinkBtn href={wa} size="sm" icon={<MessageCircle className="h-3.5 w-3.5" />}>
              WhatsApp
            </LinkBtn>
          )}
        </div>
        <div className="mt-3 space-y-1 text-[13px] text-[#A3A3A3]">
          {reg.email && <CopyText value={reg.email} label="email" />}
          <CopyText value={reg.phone} label="phone" className="font-mono" />
        </div>

        {/* Facts */}
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/10 bg-white/10">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 bg-[#161616] px-3.5 py-3">
              <dt className={EYEBROW}>{label}</dt>
              <dd className="mt-1 truncate text-sm text-[#F1F1F1]">{value}</dd>
            </div>
          ))}
        </dl>

        {reg.teamName && (
          <div className="mt-5">
            <p className={EYEBROW}>Team</p>
            <p className="mt-1.5 text-[15px] font-medium text-[#F1F1F1]">{reg.teamName}</p>
            {reg.teammates.length > 0 && (
              <ol className="mt-2 space-y-1 text-sm text-[#A3A3A3]">
                {reg.teammates.map((m, i) => (
                  <li key={`${m}-${i}`} className="flex gap-2">
                    <span className="w-4 font-mono text-[11px] text-[#5f5f5f]">{i + 2}</span>
                    {m}
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {/* Receipt */}
        {!sponsoredOnly && reg.feePkr > 0 && (canViewProofs || cash) && (
          <div className="mt-5">
            <p className={EYEBROW}>Receipt</p>
            <div className="mt-2 overflow-hidden rounded-[14px] border border-white/10 bg-[#111111]">
              {!reg.hasProof && cash ? (
                <p className="flex items-center gap-2 px-4 py-5 text-sm text-[#a7f3d0]">
                  <Banknote className="h-4 w-4 shrink-0 text-[#34d399]" aria-hidden="true" />
                  Collected in cash at registration desk
                  {reg.paymentTid ? ` (${reg.paymentTid})` : ""}
                </p>
              ) : !reg.hasProof ? (
                <p className="flex items-center gap-2 px-4 py-6 text-sm text-[#787878]">
                  <ImageOff className="h-4 w-4" aria-hidden="true" /> No screenshot uploaded
                </p>
              ) : !proof ? (
                <Spinner />
              ) : proof.url ? (
                <button
                  type="button"
                  onClick={() => onZoomProof(proof.url!)}
                  className="block w-full cursor-zoom-in"
                  aria-label="Enlarge receipt"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proof.url}
                    alt={`Payment receipt for ${reg.passCode}`}
                    className="max-h-[360px] w-full object-contain"
                  />
                </button>
              ) : (
                <p className="px-4 py-6 text-sm text-[#fca5a5]">{proof.error}</p>
              )}
            </div>
          </div>
        )}

        {(reg.createdBy || reg.verifiedBy || reg.adminNotes) && (
          <div className="mt-5 space-y-1 border-t border-white/10 pt-4 text-xs text-[#787878]">
            {reg.createdBy && (
              <p>
                Recorded by <span className="text-[#D4D4D4]">{reg.createdBy}</span>
              </p>
            )}
            {reg.verifiedBy && (
              <p>
                Reviewed by <span className="text-[#D4D4D4]">{reg.verifiedBy}</span>
                {reg.verifiedAt ? ` · ${formatStamp(reg.verifiedAt)}` : ""}
              </p>
            )}
            {reg.adminNotes && (
              <p className={reg.paymentStatus === "PAYMENT_REJECTED" ? "text-[#fca5a5]" : "text-[#D4D4D4]"}>
                “{reg.adminNotes}”
              </p>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-white/10 bg-[#161616]/95 p-4 backdrop-blur-[7px] sm:px-6">
        {reviewable && reg.paymentStatus !== "PAYMENT_VERIFIED" && (
          <Btn tone="success" busy={busy} onClick={onVerify} icon={<Check className="h-4 w-4" />} className="flex-1">
            Verify
          </Btn>
        )}
        {reviewable && reg.paymentStatus !== "PAYMENT_REJECTED" && (
          <Btn tone="danger" disabled={busy} onClick={onDecline} icon={<X className="h-4 w-4" />} className={reg.paymentStatus === "PAYMENT_VERIFIED" ? "" : "flex-1"}>
            Decline
          </Btn>
        )}
        <IconBtn label="Ticket" onClick={onTicket}>
          <Ticket className="h-4 w-4" aria-hidden="true" />
        </IconBtn>
        <a
          href={program.statusHref(reg.passCode)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open public status page"
          title="Public status page"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(241,241,241,0.3)] text-[#F1F1F1] transition-colors hover:bg-[#F1F1F1] hover:text-[#111111]"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
