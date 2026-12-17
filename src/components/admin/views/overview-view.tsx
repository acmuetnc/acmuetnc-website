"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, Banknote, ExternalLink, Settings2 } from "lucide-react";
import type { GamathonConfig } from "@/lib/gamathon-config-types";
import { formatPkr } from "@/lib/utils";
import { getBracketMeta, getProgramMeta } from "../event-programs";
import {
  STATUS_META,
  tally,
  type AdminApplication,
  type AdminInquiry,
  type AdminRegistration,
  type AdminSection,
  type RegistrationNav,
} from "../admin-types";
import {
  Badge,
  Btn,
  CountPill,
  EYEBROW,
  LinkBtn,
  PageHeader,
  cx,
  timeAgo,
} from "../admin-ui";

export function OverviewView({
  registrations,
  inquiries,
  applications,
  gamathonConfig,
  onNavigate,
  canAccessInbox = true,
  canAccessMembers = true,
  canOpenCashDesk = true,
  canManageGamathon = true,
}: {
  registrations: AdminRegistration[];
  inquiries: AdminInquiry[];
  applications: AdminApplication[];
  gamathonConfig: GamathonConfig;
  onNavigate: (section: AdminSection, nav?: RegistrationNav) => void;
  canAccessInbox?: boolean;
  canAccessMembers?: boolean;
  canOpenCashDesk?: boolean;
  canManageGamathon?: boolean;
}) {
  const [now] = useState(() => Date.now());
  const all = useMemo(() => tally(registrations), [registrations]);
  const openInquiries = inquiries.filter((i) => i.status === "OPEN");
  const newApplications = applications.filter((a) => a.status === "PENDING").length;

  const gamathonRegs = useMemo(
    () => registrations.filter((r) => r.category === "gamathon"),
    [registrations]
  );
  const games = useMemo(
    () =>
      gamathonConfig.tournaments.map((g) => ({
        game: g,
        t: tally(gamathonRegs.filter((r) => r.eventId === g.id)),
      })),
    [gamathonConfig.tournaments, gamathonRegs]
  );
  const maxGame = Math.max(1, ...games.map((g) => g.t.total));
  const gTally = tally(gamathonRegs);

  const target = new Date(gamathonConfig.eventInfo.targetIso).getTime();
  const daysLeft = Number.isFinite(target) ? Math.ceil((target - now) / 86_400_000) : null;

  const recent = useMemo(
    () =>
      [...registrations]
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
        .slice(0, 7),
    [registrations]
  );

  const today = new Date(now).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const actionTiles = [
    {
      key: "pending",
      label: "To review",
      value: all.pending,
      hot: all.pending > 0,
      compact: false,
      onClick: () =>
        onNavigate("registrations", {
          status: "PROOF_SUBMITTED_PENDING_VERIFY",
          program: "ALL",
        }),
    },
    ...(canAccessInbox
      ? [
          {
            key: "inbox",
            label: "New messages",
            value: openInquiries.length,
            hot: openInquiries.length > 0,
            compact: false,
            onClick: () => onNavigate("inbox"),
          },
        ]
      : []),
    ...(canAccessMembers
      ? [
          {
            key: "members",
            label: "New applicants",
            value: newApplications,
            hot: newApplications > 0,
            compact: false,
            onClick: () => onNavigate("members"),
          },
        ]
      : []),
    {
      key: "verified",
      label: "Verified fees",
      value: formatPkr(all.revenuePkr),
      hot: false,
      compact: true,
      onClick: () =>
        onNavigate("registrations", {
          status: "PAYMENT_VERIFIED",
          program: "ALL",
        }),
    },
  ];

  return (
    <div className="pb-28">
      <PageHeader
        title="Overview"
        meta={today}
        actions={
          canOpenCashDesk ? (
            <Btn
              size="sm"
              tone="primary"
              icon={<Banknote className="h-3.5 w-3.5" />}
              onClick={() => onNavigate("cash-desk")}
            >
              Cash desk
            </Btn>
          ) : undefined
        }
      />

      {/* Action tiles */}
      <section
        aria-label="Needs attention"
        className={cx(
          "grid grid-cols-2 gap-px overflow-hidden rounded-[20px] border border-white/15 bg-white/15",
          actionTiles.length === 2
            ? "lg:grid-cols-2"
            : actionTiles.length === 3
              ? "lg:grid-cols-3"
              : "lg:grid-cols-4"
        )}
      >
        {actionTiles.map((tile) => (
          <Tile
            key={tile.key}
            label={tile.label}
            value={tile.value}
            hot={tile.hot}
            compact={tile.compact}
            onClick={tile.onClick}
          />
        ))}
      </section>

      {/* Gamathon */}
      <section className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-[20px] bg-logo-ground lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        <div className="flex flex-col justify-between gap-8 p-6 sm:p-8">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-white/55">
              {gamathonConfig.eventInfo.shortDateLabel} · {gamathonConfig.eventInfo.shortVenue}
            </p>
            <h2 className="mt-3 font-founders text-[56px] font-semibold uppercase leading-[0.82] tracking-[-0.02em] text-white sm:text-[72px]">
              Gamathon 4.0
            </h2>
          </div>
          <dl className="grid grid-cols-3 gap-4">
            <Mini label="Days left" value={daysLeft === null ? "—" : daysLeft > 0 ? daysLeft : "Live"} />
            <Mini label="Players" value={gTally.total} />
            <Mini label="Revenue" value={formatPkr(gTally.revenuePkr).replace("PKR ", "₨")} small />
          </dl>
          <div className="flex flex-wrap gap-2">
            {canManageGamathon && (
              <Btn tone="light" size="sm" icon={<Settings2 className="h-3.5 w-3.5" />} onClick={() => onNavigate("gamathon")}>
                Settings
              </Btn>
            )}
            <LinkBtn href="/gamathon" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />} className="border-white/30 text-white">
              Live page
            </LinkBtn>
          </div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/45">
            {gamathonConfig.eventInfo.shortDeadlineLabel}
          </p>
        </div>

        <ul className="bg-[#140a20]/60 p-3 sm:p-4">
          {games.map(({ game, t }) => (
            <li key={game.id}>
              <button
                type="button"
                onClick={() => onNavigate("registrations", { program: "gamathon", bracket: game.id, status: "ALL" })}
                className="group flex w-full cursor-pointer items-center gap-4 rounded-[12px] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
              >
                <span className="w-[38%] min-w-0 sm:w-[30%]">
                  <span className="block truncate font-founders text-[22px] font-semibold uppercase leading-none text-white">
                    {game.shortName}
                  </span>
                  <span className="mt-1 block font-mono text-[10px] text-white/45">
                    {game.feeIsTbd ? "Closed" : game.feePkr === 0 ? "Free" : formatPkr(game.feePkr)}
                  </span>
                </span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${(t.total / maxGame) * 100}%`, backgroundColor: game.accentHex }}
                  />
                </span>
                <span className="w-8 text-right font-mono text-sm text-white tabular-data">{t.total}</span>
                <span className="w-9 text-right">
                  <CountPill value={t.pending} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Recent */}
      <section className={cx("mt-6 grid grid-cols-1 gap-6", canAccessInbox && "lg:grid-cols-2")}>
        <Panel title="Latest sign-ups" onMore={() => onNavigate("registrations", { status: "ALL", program: "ALL" })}>
          {recent.length === 0 ? (
            <p className="px-4 py-8 text-sm text-[#5f5f5f]">Nothing yet.</p>
          ) : (
            recent.map((r) => (
              <div key={r.passCode} className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3 last:border-0">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: getBracketMeta(r).accent }} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-[#F1F1F1]">{r.fullName}</span>
                  <span className="block truncate font-mono text-[10.5px] text-[#787878]">
                    {getProgramMeta(r.category).shortLabel} · {getBracketMeta(r).name}
                  </span>
                </span>
                <Badge color={STATUS_META[r.paymentStatus].color}>{STATUS_META[r.paymentStatus].label}</Badge>
                <span className="w-8 text-right font-mono text-[11px] text-[#5f5f5f]">{timeAgo(r.submittedAt)}</span>
              </div>
            ))
          )}
        </Panel>

        {canAccessInbox && (
          <Panel title="New messages" onMore={() => onNavigate("inbox")}>
            {openInquiries.length === 0 ? (
              <p className="px-4 py-8 text-sm text-[#5f5f5f]">Inbox zero.</p>
            ) : (
              openInquiries.slice(0, 5).map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => onNavigate("inbox")}
                  className="block w-full cursor-pointer border-b border-white/[0.07] px-4 py-3 text-left last:border-0 hover:bg-white/[0.03]"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm text-[#F1F1F1]">{i.fullName}</span>
                    <span className="font-mono text-[11px] text-[#5f5f5f]">{timeAgo(i.submittedAt)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#787878]">
                    {i.topic} — {i.message}
                  </span>
                </button>
              ))
            )}
          </Panel>
        )}
      </section>
    </div>
  );
}

function Tile({
  label,
  value,
  hot = false,
  compact = false,
  onClick,
}: {
  label: string;
  value: number | string;
  hot?: boolean;
  compact?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative cursor-pointer bg-[#111111] p-5 text-left transition-colors duration-300 hover:bg-[#181818] sm:p-6"
    >
      <span className={cx(EYEBROW, "flex items-center gap-2")}>
        {hot && <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B1A]" aria-hidden="true" />}
        {label}
      </span>
      <span
        className={cx(
          "mt-4 block font-founders font-semibold leading-[0.8] tabular-data",
          compact ? "text-[34px] sm:text-[44px]" : "text-[64px] sm:text-[80px]",
          hot ? "text-[#FF6B1A]" : "text-[#F1F1F1]"
        )}
      >
        {value}
      </span>
      <ArrowUpRight
        className="absolute right-5 top-5 h-4 w-4 text-[#5f5f5f] transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#F1F1F1]"
        aria-hidden="true"
      />
    </button>
  );
}

function Mini({ label, value, small = false }: { label: string; value: number | string; small?: boolean }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">{label}</dt>
      <dd className={cx("mt-1.5 font-founders font-semibold leading-none text-white tabular-data", small ? "text-[26px]" : "text-[40px]")}>
        {value}
      </dd>
    </div>
  );
}

function Panel({
  title,
  onMore,
  children,
}: {
  title: string;
  onMore: () => void;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[18px] border border-white/12 bg-[#161616]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <h3 className="font-founders text-[22px] font-semibold uppercase leading-none text-[#F1F1F1]">{title}</h3>
        <button
          type="button"
          onClick={onMore}
          className="ochi-hover cursor-pointer font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#A3A3A3] hover:text-white"
        >
          View all
        </button>
      </div>
      {children}
    </div>
  );
}
