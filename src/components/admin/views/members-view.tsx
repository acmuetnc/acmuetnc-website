"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Download, ExternalLink, Mail, MessageCircle, RotateCcw, Star, X } from "lucide-react";
import type { ChapterHierarchyData } from "@/data/hierarchy";
import type { MembershipStatus } from "@/lib/supabase/types";
import { MEMBERSHIP_META, type AdminApplication } from "../admin-types";
import { ChapterRosterManager } from "../chapter-roster-manager";
import {
  Badge,
  Btn,
  CopyText,
  EYEBROW,
  EmptyState,
  ErrorNote,
  LinkBtn,
  PageHeader,
  SearchInput,
  Segmented,
  Spinner,
  cx,
  downloadCsv,
  formatStamp,
  timeAgo,
  useSlashFocus,
} from "../admin-ui";

type Filter = MembershipStatus | "ALL";
type MembersTab = "roster" | "applications";

const WING_SHORT: Record<string, string> = {
  tech: "Tech",
  "non-tech": "Non-tech",
  media: "Media",
  pr: "PR",
};

function waHref(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = `92${d.slice(1)}`;
  return `https://wa.me/${d}`;
}

export function MembersView({
  applications,
  loading,
  error,
  busyId,
  onStatus,
  hierarchyData,
  hierarchyVersion,
  hierarchyBackend,
  hierarchyLoading,
  hierarchyError,
  accessToken,
  onHierarchySaved,
  onNotify,
}: {
  applications: AdminApplication[];
  loading: boolean;
  error: string | null;
  busyId: string | null;
  onStatus: (item: AdminApplication, status: MembershipStatus) => Promise<boolean>;
  hierarchyData: ChapterHierarchyData;
  hierarchyVersion: number;
  hierarchyBackend: string | null;
  hierarchyLoading: boolean;
  hierarchyError: string | null;
  accessToken: string;
  onHierarchySaved: (next: ChapterHierarchyData, backend: string | null) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
}) {
  const [tab, setTab] = useState<MembersTab>("roster");
  const [filter, setFilter] = useState<Filter>(() =>
    applications.some((a) => a.status === "PENDING") ? "PENDING" : "ALL"
  );
  const [wing, setWing] = useState("ALL");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useSlashFocus(searchRef);

  const wings = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of applications) map.set(a.wing, (map.get(a.wing) ?? 0) + 1);
    return Array.from(map.entries());
  }, [applications]);

  const q = query.trim().toLowerCase();
  const scoped = useMemo(
    () =>
      applications.filter(
        (a) =>
          (wing === "ALL" || a.wing === wing) &&
          (!q ||
            [a.fullName, a.email, a.phone, a.rollNumber, a.department, a.memberCode, a.motivation]
              .join(" ")
              .toLowerCase()
              .includes(q))
      ),
    [applications, wing, q]
  );
  const visible = filter === "ALL" ? scoped : scoped.filter((a) => a.status === filter);
  const count = (s: MembershipStatus) => scoped.filter((a) => a.status === s).length;

  const exportCsv = () =>
    downloadCsv(`members-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["Code", "Status", "Wing", "Name", "Email", "Phone", "Roll no", "Department", "Semester", "Portfolio", "Submitted", "Motivation"],
      ...visible.map((a) => [
        a.memberCode,
        MEMBERSHIP_META[a.status].label,
        a.wingLabel,
        a.fullName,
        a.email,
        a.phone,
        a.rollNumber,
        a.department,
        a.semester,
        a.portfolioUrl,
        formatStamp(a.submittedAt),
        a.motivation,
      ]),
    ]);

  const pendingApps = applications.filter((a) => a.status === "PENDING").length;

  return (
    <div className="pb-28">
      <PageHeader
        title="Members"
        meta={
          tab === "roster"
            ? `${hierarchyData.positions.length} active seats · Term ${hierarchyData.meta.term}`
            : `${count("PENDING")} new · ${count("ACCEPTED")} accepted · ${applications.length} total`
        }
        actions={
          tab === "applications" ? (
            <Btn size="sm" icon={<Download className="h-3.5 w-3.5" />} onClick={exportCsv} disabled={visible.length === 0}>
              CSV
            </Btn>
          ) : (
            <LinkBtn size="sm" href="/hierarchy" icon={<ExternalLink className="h-3.5 w-3.5" />}>
              View /hierarchy
            </LinkBtn>
          )
        }
      />

      <div className="mb-4">
        <Segmented<MembersTab>
          label="Members workspace"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "roster",
              label: "Chapter roster",
              count: hierarchyData.positions.length,
            },
            {
              value: "applications",
              label: "Applications",
              count: applications.length,
              dot: pendingApps > 0 ? "#FF6B1A" : undefined,
            },
          ]}
        />
      </div>

      {tab === "roster" ? (
        <ChapterRosterManager
          key={hierarchyVersion}
          data={hierarchyData}
          storageBackend={hierarchyBackend}
          accessToken={accessToken}
          loading={hierarchyLoading}
          error={hierarchyError}
          onSaved={onHierarchySaved}
          onNotify={onNotify}
        />
      ) : (
        <>
          <div className="space-y-2.5 border-b border-white/10 pb-3">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <SearchInput ref={searchRef} value={query} onChange={setQuery} placeholder="Name, roll no, department…" className="md:max-w-sm md:flex-1" />
          {wings.length > 1 && (
            <Segmented
              label="Wing"
              value={wing}
              onChange={setWing}
              options={[
                { value: "ALL", label: "All wings", count: applications.length },
                ...wings.map(([w, n]) => ({ value: w, label: WING_SHORT[w] ?? w, count: n })),
              ]}
            />
          )}
        </div>
        <Segmented<Filter>
          label="Status"
          value={filter}
          onChange={setFilter}
          options={[
            ...(Object.keys(MEMBERSHIP_META) as MembershipStatus[]).map((s) => ({
              value: s,
              label: MEMBERSHIP_META[s].label,
              count: count(s),
              dot: MEMBERSHIP_META[s].color,
            })),
            { value: "ALL" as const, label: "All", count: scoped.length },
          ]}
        />
      </div>

      {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}

      {loading && applications.length === 0 ? (
        <Spinner label="Loading applications" />
      ) : visible.length === 0 ? (
        <EmptyState title={filter === "PENDING" && !q ? "All reviewed" : "Nothing here"} />
      ) : (
        <ul>
          {visible.map((a) => {
            const expanded = open === a.id;
            const meta = MEMBERSHIP_META[a.status];
            const busy = busyId === a.id;
            return (
              <li key={a.id} className="border-b border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : a.id)}
                  aria-expanded={expanded}
                  className={cx(
                    "relative flex w-full cursor-pointer items-center gap-4 py-3.5 pl-4 pr-2 text-left transition-colors",
                    expanded ? "bg-white/[0.05]" : "hover:bg-white/[0.03]"
                  )}
                >
                  {a.status === "PENDING" && (
                    <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#FF6B1A]" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-[#F1F1F1]">{a.fullName}</span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] text-[#787878]">
                      {a.rollNumber} · {a.department} · Sem {a.semester}
                    </span>
                  </span>
                  <span className="hidden w-20 text-right text-xs text-[#A3A3A3] sm:block">{WING_SHORT[a.wing] ?? a.wing}</span>
                  <span className="hidden w-[100px] md:block">
                    <Badge color={meta.color}>{meta.label}</Badge>
                  </span>
                  <span className="w-10 text-right font-mono text-[11px] text-[#5f5f5f]">{timeAgo(a.submittedAt)}</span>
                  <ChevronDown className={cx("h-4 w-4 text-[#5f5f5f] transition-transform", expanded && "rotate-180")} aria-hidden="true" />
                </button>

                {expanded && (
                  <div className="bg-white/[0.05] px-4 pb-5 pt-1">
                    <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#787878]">
                      {a.memberCode} · {a.wingLabel} · {formatStamp(a.submittedAt)}
                    </p>
                    <p className={cx(EYEBROW, "mt-4")}>Why they want in</p>
                    <p className="mt-1.5 max-w-3xl whitespace-pre-wrap text-[15px] leading-relaxed text-[#F1F1F1]">
                      {a.motivation}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-[#A3A3A3]">
                      <CopyText value={a.email} label="email" />
                      <CopyText value={a.phone} label="phone" className="font-mono" />
                      {a.portfolioUrl && (
                        <a href={a.portfolioUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#FF8A47] hover:underline">
                          Portfolio <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {a.status !== "ACCEPTED" && (
                        <Btn size="sm" tone="success" busy={busy} icon={<Check className="h-3.5 w-3.5" />} onClick={() => void onStatus(a, "ACCEPTED")}>
                          Accept
                        </Btn>
                      )}
                      {a.status === "PENDING" && (
                        <Btn size="sm" disabled={busy} icon={<Star className="h-3.5 w-3.5" />} onClick={() => void onStatus(a, "SHORTLISTED")}>
                          Shortlist
                        </Btn>
                      )}
                      {a.status !== "REJECTED" && (
                        <Btn size="sm" tone="danger" disabled={busy} icon={<X className="h-3.5 w-3.5" />} onClick={() => void onStatus(a, "REJECTED")}>
                          Reject
                        </Btn>
                      )}
                      {a.status !== "PENDING" && (
                        <Btn size="sm" tone="ghost" disabled={busy} icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={() => void onStatus(a, "PENDING")}>
                          Reset
                        </Btn>
                      )}
                      <span className="mx-1 hidden h-8 w-px bg-white/10 sm:block" aria-hidden="true" />
                      <LinkBtn size="sm" external={false} href={`mailto:${a.email}`} icon={<Mail className="h-3.5 w-3.5" />}>
                        Email
                      </LinkBtn>
                      <LinkBtn size="sm" href={waHref(a.phone)} icon={<MessageCircle className="h-3.5 w-3.5" />}>
                        WhatsApp
                      </LinkBtn>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
        </>
      )}
    </div>
  );
}
