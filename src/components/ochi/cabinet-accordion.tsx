"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AcmLogo } from "@/components/acm-logo";
import {
  formatPhoneHref,
  hierarchyData as defaultHierarchyData,
  type HierarchyPosition,
} from "@/data/hierarchy";
import { buildPositionsById } from "@/lib/hierarchy-config-types";
import { OchiActionPill, OchiTag, Rounded } from "./rounded-button";

const CABINET_HIGHLIGHT_IDS = [
  "president",
  "vp-tech",
  "vp-non-tech",
  "general-secretary",
  "director-event-operations",
];

export function OchiCabinetAndCards({
  positions = defaultHierarchyData.positions,
}: {
  positions?: HierarchyPosition[];
}) {
  const byId = buildPositionsById(positions);
  const highlighted = CABINET_HIGHLIGHT_IDS.map((id) => byId[id]).filter(Boolean);
  const rows = highlighted.length > 0 ? highlighted : positions.slice(0, 5);

  const [activeId, setActiveId] = useState<string | null>(
    rows[0]?.id ?? null
  );

  const toggleRow = (id: string) => {
    setActiveId((prev) => (prev === id ? null : id));
  };

  return (
    <section className="relative z-20 w-full bg-[#111111] text-[#F1F1F1] ochi-py">
      <h2 className="ochi-subheading ochi-px pb-10 text-[#F1F1F1]">
        Chapter leadership
      </h2>

      <div>
        {rows.map((officer, index) => {
          const isOpen = activeId === officer.id;
          return (
            <div
              key={officer.id}
              className={`w-full flex flex-col py-2.5 ${index === 0
                  ? "border-y border-[rgba(241,241,241,0.22)]"
                  : "border-b border-[rgba(241,241,241,0.22)]"
                }`}
            >
              <div className="w-full flex items-center justify-between py-2.5 ochi-px gap-4">
                <div className="w-1/2 flex items-center gap-4 min-w-0">
                  <div className="sm:w-[46%] min-w-0">
                    <Link
                      href="/hierarchy"
                      className="ochi-small font-normal font-neue text-[#F1F1F1] link-flash truncate"
                    >
                      {officer.shortTitle}
                    </Link>
                  </div>
                  <div className="hidden md:block">
                    <span
                      className={`ochi-small font-normal font-neue text-[#A3A3A3] transition-opacity duration-200 ${isOpen ? "opacity-100" : "opacity-0"
                        }`}
                    >
                      Portfolio:
                    </span>
                  </div>
                </div>

                <div className="w-1/2 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="ochi-small font-normal font-neue text-[#F1F1F1] truncate">
                      {officer.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleRow(officer.id)}
                    aria-expanded={isOpen}
                    className={`ochi-small font-normal font-neue uppercase shrink-0 transition-colors duration-200 ${isOpen
                        ? "text-[#A3A3A3]"
                        : "text-[#F1F1F1] link-flash"
                      }`}
                  >
                    {isOpen ? "close" : "read"}
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ ease: [0.4, 0, 0.2, 1], duration: 0.55 }}
                    className="overflow-hidden"
                  >
                    <div className="w-full flex flex-col lg:flex-row justify-between ochi-px py-6 gap-6">
                      <div className="hidden lg:block lg:w-[22%]" />
                      <div className="lg:w-[28%] flex flex-col gap-2.5">
                        <OchiActionPill
                          href={`/hierarchy?officer=${officer.id}`}
                          title="inspect 3d pass"
                        />
                        <OchiActionPill
                          href="/contact"
                          title="contact desk"
                        />
                        {officer.contact.email && (
                          <OchiTag
                            href={`mailto:${officer.contact.email}`}
                            title={officer.contact.email}
                          />
                        )}
                        {officer.contact.phone && (
                          <OchiTag
                            href={formatPhoneHref(officer.contact.phone)}
                            title={officer.contact.phone}
                            mono
                          />
                        )}
                      </div>
                      <div className="lg:w-[40%] flex flex-col gap-4">
                        <div className="relative w-[112px] h-[126px] rounded-[10px] overflow-hidden border border-white/15 bg-[#181818]">
                          <Image
                            src={officer.picture}
                            alt={`${officer.name}, ${officer.title}`}
                            fill
                            sizes="120px"
                            className="object-cover object-top"
                          />
                        </div>
                        <p className="ochi-small font-neue text-[#D4D4D4] leading-relaxed">
                          {officer.description}
                        </p>
                      </div>
                      <div className="hidden lg:block lg:w-[10%]" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Exact 3-Card Ochi Ratings Band Showcase in ACM Theme Colors */}
      <div className="ochi-px pt-14 md:pt-20">
        <div className="w-full flex flex-col lg:flex-row gap-4">
          {/* Card 1: 50% Width Signature Deep ACM Cobalt Card with SVG Logo */}
          <div className="lg:w-1/2 h-[340px] sm:h-[400px] lg:h-[460px] rounded-[12px] bg-logo-ground border border-white/15 relative flex items-center justify-center p-8">
            <AcmLogo
              variant="color-light-text"
              className="w-[180px] sm:w-[220px] h-auto"
            />
            <Link
              href="/hierarchy"
              className="absolute bottom-7 left-7 rounded-full border border-[#FF6B1A] px-3.5 py-1.5 text-xs sm:text-sm font-neue uppercase tracking-wider text-[#FF6B1A] hover:bg-[#FF6B1A] hover:text-[#111111] transition-colors"
            >
              &copy;2026–27 · UET NC
            </Link>
          </div>

          {/* Right 50%: Two Equal Dark Cards */}
          <div className="lg:w-1/2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-[320px] sm:h-[400px] lg:h-[460px] rounded-[12px] bg-[#1C1C1C] border border-white/10 relative flex flex-col items-center justify-center p-6 text-center">
              <span className="font-founders font-bold text-[88px] sm:text-[104px] leading-none text-[#F1F1F1] tabular-data">
                24
              </span>
              <span className="mt-1 text-xs font-neue uppercase tracking-widest text-[#A3A3A3]">
                Officers &middot; 3 Wings
              </span>

              <Link
                href="/hierarchy"
                className="group absolute left-6 bottom-7 rounded-full border border-[#F1F1F1]/70 text-[#F1F1F1] hover:text-[#111111] transition-colors"
              >
                <Rounded className="py-1.5" backgroundColor="#F1F1F1">
                  <span className="relative z-10 px-4 py-0.5 text-xs sm:text-sm font-neue uppercase tracking-wider">
                    2026–27 Hierarchy
                  </span>
                </Rounded>
              </Link>
            </div>

            <div className="h-[320px] sm:h-[400px] lg:h-[460px] rounded-[12px] bg-[#1C1C1C] border border-white/10 relative flex flex-col items-center justify-center p-6 text-center">
              <span className="font-founders font-bold text-[82px] sm:text-[98px] leading-none text-[#FF6B1A] tabular-data">
                JOIN
              </span>
              <span className="mt-1 text-xs font-neue uppercase tracking-widest text-[#A3A3A3]">
                Term 2026–27 Recruitment
              </span>

              <Link
                href="/join"
                className="group absolute left-6 bottom-7 rounded-full border border-[#FF6B1A]/85 text-[#FF6B1A] hover:text-[#111111] transition-colors"
              >
                <Rounded className="py-1.5" backgroundColor="#FF6B1A">
                  <span className="relative z-10 px-4 py-0.5 text-xs sm:text-sm font-neue uppercase tracking-wider">
                    Join ACM Society
                  </span>
                </Rounded>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
