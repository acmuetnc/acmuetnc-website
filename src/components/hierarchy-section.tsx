"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Mail,
  Phone,
  RotateCw,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import { AcmLogo } from "./acm-logo";
import { InstagramIcon } from "./instagram-icon";
import Lanyard from "./lanyard/Lanyard";
import { OchiButton, OchiFilterPill } from "./ochi/rounded-button";
import {
  generateAcmStrapTexture,
  generateOfficerLanyardTextures,
  type OfficerCardTextures,
} from "@/lib/lanyard-card-textures";
import {
  formatPhoneHref,
  hierarchyData as defaultHierarchyData,
  type ChapterHierarchyData,
  type HierarchyPosition,
  type WingId,
} from "@/data/hierarchy";
import { buildPositionsById } from "@/lib/hierarchy-config-types";

function getWingColor(wing: WingId): string {
  if (wing === "executive") return "#FF6B1A";
  if (wing === "non-tech") return "#9A46FF";
  return "#4C8DFF";
}

function getWingGlow(wing: WingId): string {
  if (wing === "executive") {
    return "radial-gradient(circle at 50% 48%, rgba(255, 107, 26, 0.16) 0%, rgba(58, 29, 92, 0.24) 38%, rgba(17, 17, 17, 0) 72%)";
  }
  if (wing === "non-tech") {
    return "radial-gradient(circle at 50% 48%, rgba(154, 70, 255, 0.18) 0%, rgba(58, 29, 92, 0.24) 38%, rgba(17, 17, 17, 0) 72%)";
  }
  return "radial-gradient(circle at 50% 48%, rgba(24, 80, 205, 0.22) 0%, rgba(58, 29, 92, 0.28) 38%, rgba(17, 17, 17, 0) 72%)";
}

function HierarchyContent({ data }: { data: ChapterHierarchyData }) {
  const positionsById = useMemo(
    () => buildPositionsById(data.positions),
    [data.positions]
  );

  const wingFilters = useMemo<
    { id: "all" | WingId; label: string; count: number }[]
  >(
    () => [
      { id: "all", label: "All", count: data.positions.length },
      {
        id: "executive",
        label: "Exec",
        count: data.positions.filter((p) => p.wing === "executive").length,
      },
      {
        id: "tech",
        label: "Tech",
        count: data.positions.filter((p) => p.wing === "tech").length,
      },
      {
        id: "non-tech",
        label: "Non-Tech",
        count: data.positions.filter((p) => p.wing === "non-tech").length,
      },
    ],
    [data.positions]
  );

  const searchParams = useSearchParams();
  const officerParam = searchParams.get("officer");
  const validParamId =
    officerParam && positionsById[officerParam] ? officerParam : null;

  const [wingFilter, setWingFilter] = useState<"all" | WingId>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [manualSelection, setManualSelection] = useState<{
    id: string;
    forParam: string | null;
  } | null>(null);
  const [randomInitialId, setRandomInitialId] = useState<string | null>(null);

  // Drop a random position each time /hierarchy is visited (unless ?officer= is specified)
  useEffect(() => {
    if (validParamId) return;
    const pool = data.positions;
    if (!pool.length) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) {
      setRandomInitialId(picked.id);
      setReplaySignal((prev) => prev + 1);
    }
  }, [validParamId, data.positions]);

  const selectedId =
    manualSelection && manualSelection.forParam === officerParam
      ? manualSelection.id
      : validParamId ?? randomInitialId ?? data.meta.rootId;

  const [flipSignal, setFlipSignal] = useState(0);
  const [replaySignal, setReplaySignal] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);
  const [strapUrl, setStrapUrl] = useState<string>("");
  const [textures, setTextures] = useState<OfficerCardTextures | null>(null);

  const selectedOfficer: HierarchyPosition =
    positionsById[selectedId] ?? data.positions[0];

  const chainOfCommand = useMemo(
    () =>
      [...selectedOfficer.chainOfCommand, selectedOfficer.id]
        .map((id) => positionsById[id])
        .filter((item): item is HierarchyPosition => Boolean(item)),
    [selectedOfficer, positionsById]
  );

  const directReports = useMemo(
    () =>
      selectedOfficer.directReports
        .map((id) => positionsById[id])
        .filter((item): item is HierarchyPosition => Boolean(item)),
    [selectedOfficer, positionsById]
  );

  const filteredPositions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.positions.filter((pos) => {
      if (wingFilter !== "all" && pos.wing !== wingFilter) return false;
      if (!q) return true;
      return (
        pos.name.toLowerCase().includes(q) ||
        pos.title.toLowerCase().includes(q) ||
        (pos.department?.toLowerCase().includes(q) ?? false) ||
        pos.tier.toLowerCase().includes(q)
      );
    });
  }, [wingFilter, searchQuery, data.positions]);

  const groupedByTier = useMemo(() => {
    return data.tiers
      .map((tier) => ({
        tier,
        officers: filteredPositions.filter((p) => p.rank === tier.rank),
      }))
      .filter((group) => group.officers.length > 0);
  }, [filteredPositions, data.tiers]);

  useEffect(() => {
    let active = true;
    generateAcmStrapTexture().then((url) => {
      if (active) setStrapUrl(url);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const chainLabels = chainOfCommand.map((n) => n.shortTitle);
    const directReportLabels = directReports.map(
      (r) => `${r.name} (${r.shortTitle})`
    );
    generateOfficerLanyardTextures(
      selectedOfficer,
      chainLabels,
      directReportLabels,
      data.meta.totalPositions
    ).then((result) => {
      if (active) setTextures(result);
    });
    return () => {
      active = false;
    };
  }, [selectedOfficer, chainOfCommand, directReports, data.meta.totalPositions]);

  const selectOfficer = useCallback(
    (id: string) => {
      setManualSelection({ id, forParam: officerParam });
      setReplaySignal((prev) => prev + 1);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        document
          .getElementById("person-detail-stage")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [officerParam]
  );

  const selectRandomOfficer = useCallback(() => {
    const candidates = data.positions.filter(
      (p) => p.id !== selectedOfficer.id
    );
    const pool = candidates.length ? candidates : data.positions;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) selectOfficer(picked.id);
  }, [selectedOfficer.id, selectOfficer, data.positions]);

  const handleWebGLError = useCallback(() => {
    setWebglFailed(true);
  }, []);

  const prevOfficer = selectedOfficer.precededBy
    ? positionsById[selectedOfficer.precededBy]
    : null;
  const nextOfficer = selectedOfficer.precedes
    ? positionsById[selectedOfficer.precedes]
    : null;

  const formattedPrecedence = String(selectedOfficer.precedence).padStart(
    2,
    "0"
  );

  return (
    <section
      id="hierarchy"
      aria-label="Chapter Hierarchy Interactive 3D Credential Studio"
      className="w-full bg-[#111111] min-h-[calc(100vh-72px)] border-b border-[rgba(241,241,241,0.14)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_410px] items-stretch">
        {/* Open Full-Space Holographic Lanyard Studio (No enclosing box around card info) */}
        <div
          id="person-detail-stage"
          className="relative h-[74vh] min-h-[560px] max-h-[760px] lg:max-h-none lg:h-[calc(100vh-72px)] lg:min-h-[680px] w-full overflow-hidden bg-[#111111] scroll-mt-20"
        >
          {/* Ambient Wing-Tinted Radial Halo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-all duration-700"
            style={{ background: getWingGlow(selectedOfficer.wing) }}
          />

          {/* Subtle Architectural Studio Crosshair Rules */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
          >
            <div className="absolute inset-x-0 top-1/2 h-px bg-[rgba(241,241,241,0.08)]" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-[rgba(241,241,241,0.08)]" />
          </div>

          {/* Monumental Crossfading Architectural Ghost Typography behind Lanyard */}
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedOfficer.id}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.45, ease: [0.33, 1, 0.68, 1] }}
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden"
            >
              <div className="flex items-start justify-between pt-10 sm:pt-12">
                <p className="font-founders uppercase font-bold text-[15vw] sm:text-[13vw] lg:text-[9.5vw] leading-[0.82] tracking-[-0.03em] text-white/[0.045] max-w-[78%] break-words">
                  {selectedOfficer.name}
                </p>
                <span className="font-founders font-bold text-[18vw] lg:text-[11vw] leading-[0.78] text-white/[0.04] tabular-data">
                  {formattedPrecedence}
                </span>
              </div>

              <div className="flex items-end justify-between pb-10 sm:pb-12">
                <p className="font-founders uppercase font-bold text-[10vw] lg:text-[6.2vw] leading-[0.86] tracking-[-0.02em] text-white/[0.035] max-w-[90%]">
                  {selectedOfficer.tier.toLowerCase() ===
                    selectedOfficer.shortTitle.toLowerCase()
                    ? "Executive Council"
                    : `${selectedOfficer.tier} · ${selectedOfficer.shortTitle}`}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Primary Interactive 3D Holographic Lanyard Canvas */}
          <div className="relative z-10 h-full w-full">
            {!webglFailed ? (
              <Lanyard
                frontImage={textures?.frontUrl || selectedOfficer.picture}
                backImage={textures?.backUrl}
                strapImage={strapUrl || undefined}
                cardColor="#12131A"
                strapColor="#1B0E2A"
                orientation="portrait"
                finish="glossy"
                metal="silver"
                edgeColor="#FF6B1A"
                cornerRadius={0.28}
                size={0.64}
                anchor="center"
                strapLength={0.38}
                strapWidth={0.56}
                gravity={1}
                damping={0.5}
                elasticity={0.5}
                breeze={0.55}
                flipSignal={flipSignal}
                replaySignal={replaySignal}
                onWebGLError={handleWebGLError}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-8">
                <div className="relative aspect-[1.6/2.25] h-full max-h-[520px] overflow-hidden rounded-[22px] border border-white/25 bg-[#12131A] shadow-2xl">
                  <Image
                    src={textures?.frontUrl || selectedOfficer.picture}
                    alt={selectedOfficer.name}
                    fill
                    sizes="380px"
                    unoptimized={Boolean(textures?.frontUrl)}
                    className="object-cover object-top"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Whisper-Minimal Floating Corner HUD (never obscures the Lanyard card) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <AcmLogo
                  variant="color-light-text"
                  className="h-6 w-auto"
                />
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#A3A3A3]">
                  Term {data.meta.term}
                </span>
              </div>

              {/* Interactive Chain of Command Breadcrumbs */}
              <nav
                aria-label="Chain of command breadcrumbs"
                className="pointer-events-auto flex flex-wrap items-center gap-1"
              >
                {chainOfCommand.map((node, idx) => {
                  const active = node.id === selectedOfficer.id;
                  return (
                    <span
                      key={node.id}
                      className="inline-flex items-center gap-1"
                    >
                      <button
                        type="button"
                        onClick={() => selectOfficer(node.id)}
                        className={`rounded-full px-2.5 py-0.5 font-neue text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${active
                            ? "bg-[#FF6B1A] font-semibold text-[#111111]"
                            : "border border-[rgba(241,241,241,0.18)] bg-[#111111]/75 text-[#D4D4D4] backdrop-blur-sm hover:border-[#FF6B1A] hover:text-[#F1F1F1]"
                          }`}
                      >
                        {node.shortTitle}
                      </button>
                      {idx < chainOfCommand.length - 1 && (
                        <ChevronRight
                          className="h-3 w-3 text-[#787878]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6">
            <span className="rounded-full border border-[rgba(241,241,241,0.14)] bg-[#111111]/70 px-3 py-1 font-neue text-[11px] uppercase tracking-wider text-[#A3A3A3] backdrop-blur-sm">
              Drag to swing · Click card to flip
            </span>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                disabled={!prevOfficer}
                onClick={() => prevOfficer && selectOfficer(prevOfficer.id)}
                aria-label={
                  prevOfficer
                    ? `Previous officer: ${prevOfficer.name}`
                    : "No previous officer"
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(241,241,241,0.24)] bg-[#111111]/80 text-[#F1F1F1] backdrop-blur-sm transition-colors hover:border-[#FF6B1A] hover:text-[#FF6B1A] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={!nextOfficer}
                onClick={() => nextOfficer && selectOfficer(nextOfficer.id)}
                aria-label={
                  nextOfficer
                    ? `Next officer: ${nextOfficer.name}`
                    : "No next officer"
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(241,241,241,0.24)] bg-[#111111]/80 text-[#F1F1F1] backdrop-blur-sm transition-colors hover:border-[#FF6B1A] hover:text-[#FF6B1A] disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={selectRandomOfficer}
                aria-label="Drop random officer pass"
                title="Drop random officer"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(241,241,241,0.24)] bg-[#111111]/80 text-[#F1F1F1] backdrop-blur-sm transition-colors hover:border-[#FF6B1A] hover:text-[#FF6B1A] cursor-pointer"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
              </button>

              <OchiButton
                title="Flip Pass"
                variant="outline"
                size="sm"
                onClick={() => setFlipSignal((prev) => prev + 1)}
                icon={<RotateCw size={13} aria-hidden="true" />}
              />

              {selectedOfficer.contact.phone && (
                <a
                  href={formatPhoneHref(selectedOfficer.contact.phone)}
                  aria-label={`Call ${selectedOfficer.name} at ${selectedOfficer.contact.phone}`}
                  title={selectedOfficer.contact.phone}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[rgba(241,241,241,0.24)] bg-[#111111]/80 px-3 font-mono text-xs tabular-data text-[#F1F1F1] backdrop-blur-sm transition-colors hover:border-[#FF6B1A] hover:bg-[#FF6B1A] hover:text-[#111111]"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {selectedOfficer.contact.phone}
                  </span>
                </a>
              )}

              {selectedOfficer.contact.email && (
                <a
                  href={`mailto:${selectedOfficer.contact.email}`}
                  aria-label={`Email ${selectedOfficer.name} at ${selectedOfficer.contact.email}`}
                  title={selectedOfficer.contact.email}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(241,241,241,0.24)] bg-[#111111]/80 text-[#F1F1F1] backdrop-blur-sm transition-colors hover:border-[#FF6B1A] hover:bg-[#FF6B1A] hover:text-[#111111]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

              <a
                href={
                  selectedOfficer.contact.instagram ||
                  data.meta.instagram
                }
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${selectedOfficer.name} Instagram`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(241,241,241,0.24)] bg-[#111111]/80 text-[#FF6B1A] backdrop-blur-sm transition-colors hover:border-[#FF6B1A] hover:bg-[#FF6B1A] hover:text-[#111111]"
              >
                <InstagramIcon className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Roster rail — follows the cabinet accordion + desk card language */}
        <aside
          aria-label="Chapter hierarchy roster directory"
          data-lenis-prevent
          className="lg:h-[calc(100vh-72px)] lg:min-h-[680px] lg:overflow-y-auto border-t lg:border-t-0 lg:border-l border-[rgba(241,241,241,0.16)] bg-[#111111] [scrollbar-width:thin] [scrollbar-color:rgba(241,241,241,0.22)_transparent]"
        >
          {/* Sticky Filter & Search Rail Header */}
          <div className="sticky top-0 z-20 border-b border-[rgba(241,241,241,0.16)] bg-[#111111]/95 px-5 py-4 backdrop-blur-md space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF6B1A] opacity-60" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FF6B1A]" />
                </span>
                <h1 className="ochi-small font-neue font-medium uppercase tracking-wide text-[#F1F1F1]">
                  Chapter Roster · {data.meta.totalPositions} Seats
                </h1>
              </div>
            </div>

            {/* Wing Filter Pills using OchiFilterPill */}
            <div
              role="tablist"
              aria-label="Filter hierarchy by wing"
              className="flex flex-wrap gap-1.5"
            >
              {wingFilters.map((item) => (
                <OchiFilterPill
                  key={item.id}
                  role="tab"
                  size="xs"
                  label={item.label}
                  count={item.count}
                  active={wingFilter === item.id}
                  onClick={() => setWingFilter(item.id)}
                />
              ))}
            </div>

            {/* Ochi Hairline Search Input */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#787878]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, role, or dept..."
                aria-label={`Search ACM ${data.meta.term} officers`}
                className="h-9 w-full border-b border-[rgba(241,241,241,0.22)] bg-transparent pl-6 pr-7 text-xs font-neue text-[#F1F1F1] placeholder:text-[#787878] focus:border-[#FF6B1A] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear officer search"
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-[#787878] hover:text-[#F1F1F1]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Tier-grouped hairline rows */}
          <div>
            {groupedByTier.length === 0 ? (
              <div className="p-8 text-center">
                <p className="font-founders uppercase text-2xl font-bold text-[#F1F1F1]">
                  No matching seats
                </p>
                <p className="mt-1.5 text-xs text-[#A3A3A3]">
                  Clear search or switch back to All officers.
                </p>
                <div className="mt-4 flex justify-center">
                  <OchiButton
                    title="Reset Filters"
                    variant="orange"
                    size="sm"
                    onClick={() => {
                      setWingFilter("all");
                      setSearchQuery("");
                    }}
                  />
                </div>
              </div>
            ) : (
              groupedByTier.map(({ tier, officers }) => (
                <div
                  key={tier.key}
                  className="border-b border-[rgba(241,241,241,0.12)]"
                >
                  <div className="flex items-center justify-between px-5 pb-2.5 pt-6">
                    <span className="flex items-center gap-2.5 font-neue text-[11px] font-medium uppercase tracking-widest text-[#A3A3A3]">
                      <span
                        aria-hidden="true"
                        className="h-px w-5 bg-[#FF6B1A]"
                      />
                      Tier {tier.rank} · {tier.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#787878] tabular-data">
                      {officers.length}
                    </span>
                  </div>

                  <div className="divide-y divide-[rgba(241,241,241,0.08)] border-t border-[rgba(241,241,241,0.08)]">
                    {officers.map((officer) => {
                      const isSelected = officer.id === selectedOfficer.id;
                      const wingColor = getWingColor(officer.wing);
                      const wingLabel =
                        officer.wing === "executive"
                          ? "Executive"
                          : officer.wing === "tech"
                            ? "Tech wing"
                            : "Non-tech wing";

                      return (
                        <div
                          key={officer.id}
                          className={`relative transition-colors duration-300 ${isSelected ? "bg-logo-ground" : "bg-[#111111]"
                            }`}
                        >
                          {/* Active left accent bar */}
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-0 left-0 z-10 w-1 bg-[#FF6B1A]"
                            />
                          )}

                          <button
                            type="button"
                            onClick={() => selectOfficer(officer.id)}
                            aria-pressed={isSelected}
                            className={`group flex w-full cursor-pointer items-center gap-3.5 px-5 py-3.5 text-left transition-colors duration-300 ${isSelected ? "" : "hover:bg-[#171717]"
                              }`}
                          >
                            <span
                              className={`w-6 shrink-0 font-mono text-xs tabular-data transition-colors ${isSelected
                                  ? "font-bold text-[#FF6B1A]"
                                  : "text-[#787878] group-hover:text-[#A3A3A3]"
                                }`}
                            >
                              {String(officer.precedence).padStart(2, "0")}
                            </span>

                            <div
                              className={`relative h-[58px] w-[46px] shrink-0 overflow-hidden rounded-[10px] border bg-[#181818] transition-colors duration-300 ${isSelected
                                  ? "border-[#FF6B1A]"
                                  : "border-white/15 group-hover:border-white/40"
                                }`}
                            >
                              <Image
                                src={officer.picture}
                                alt={`${officer.name}, ${officer.title}`}
                                fill
                                sizes="56px"
                                className="object-cover object-top transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.09]"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="truncate font-founders text-[22px] font-bold uppercase leading-[0.9] tracking-[-0.01em] text-[#F1F1F1]">
                                {officer.name}
                              </p>
                              <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: wingColor }}
                                  aria-hidden="true"
                                />
                                <p
                                  className={`truncate font-neue text-xs ${isSelected
                                      ? "font-medium text-[#FF6B1A]"
                                      : "text-[#A3A3A3] group-hover:text-[#D4D4D4]"
                                    }`}
                                >
                                  {officer.shortTitle}
                                </p>
                              </div>
                            </div>

                            <span
                              aria-hidden="true"
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-300 ${isSelected
                                  ? "border-[#FF6B1A] bg-[#FF6B1A] text-[#111111]"
                                  : "border-white/25 text-[#A3A3A3] group-hover:border-[#FF6B1A] group-hover:bg-[#FF6B1A] group-hover:text-[#111111]"
                                }`}
                            >
                              <ArrowUpRight size={15} strokeWidth={1.5} />
                            </span>
                          </button>

                          {/* Cabinet-style expanding detail for the active seat */}
                          <AnimatePresence initial={false}>
                            {isSelected && (
                              <motion.div
                                key="detail"
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{
                                  ease: [0.4, 0, 0.2, 1],
                                  duration: 0.55,
                                }}
                                className="overflow-hidden"
                              >
                                <div className="space-y-3.5 pb-5 pl-[58px] pr-5">
                                  <p className="line-clamp-4 font-neue text-xs leading-relaxed text-[#D4D4D4]">
                                    {officer.description}
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(241,241,241,0.28)] px-3 py-1 font-neue text-[11px] font-medium uppercase tracking-wider text-[#D4D4D4]">
                                      <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{ backgroundColor: wingColor }}
                                        aria-hidden="true"
                                      />
                                      {wingLabel}
                                    </span>
                                    {officer.department && (
                                      <span className="inline-flex items-center rounded-full border border-[rgba(241,241,241,0.28)] px-3 py-1 font-neue text-[11px] font-medium uppercase tracking-wider text-[#D4D4D4]">
                                        {officer.department}
                                      </span>
                                    )}
                                    {officer.contact.phone && (
                                      <a
                                        href={formatPhoneHref(
                                          officer.contact.phone
                                        )}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-[#FF6B1A]/50 bg-[#FF6B1A]/10 px-3 py-1 font-mono text-[11px] font-medium tabular-data text-[#F1F1F1] transition-colors hover:border-[#FF6B1A] hover:bg-[#FF6B1A] hover:text-[#111111]"
                                      >
                                        <Phone
                                          className="h-3 w-3 shrink-0"
                                          aria-hidden="true"
                                        />
                                        <span>{officer.contact.phone}</span>
                                      </a>
                                    )}
                                    {officer.contact.email && (
                                      <a
                                        href={`mailto:${officer.contact.email}`}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(241,241,241,0.28)] px-3 py-1 font-mono text-[11px] font-medium text-[#D4D4D4] transition-colors hover:border-[#FF6B1A] hover:bg-[#FF6B1A] hover:text-[#111111]"
                                      >
                                        <Mail
                                          className="h-3 w-3 shrink-0"
                                          aria-hidden="true"
                                        />
                                        <span>{officer.contact.email}</span>
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

export function HierarchySection({
  data = defaultHierarchyData,
}: {
  data?: ChapterHierarchyData;
}) {
  return (
    <Suspense
      fallback={
        <section className="w-full min-h-[calc(100vh-72px)] bg-[#111111] flex items-center justify-center p-10">
          <div className="h-[520px] w-full rounded-[20px] border border-[rgba(241,241,241,0.14)] bg-[#181818] animate-pulse" />
        </section>
      }
    >
      <HierarchyContent data={data} />
    </Suspense>
  );
}
