import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Mail, Phone } from "lucide-react";
import { buildKeyContactOfficers } from "@/data/contact";
import { formatPhoneHref } from "@/data/hierarchy";
import { getHierarchyData } from "@/lib/hierarchy-config";
import { OchiNavbar } from "@/components/ochi/navbar";
import { OchiContactForm } from "@/components/ochi/contact-form";
import { OchiContactFaq } from "@/components/ochi/contact-faq";
import { OchiContactSocials } from "@/components/ochi/contact-socials";
import { OchiFooter } from "@/components/ochi/footer";
import { OchiParallax } from "@/components/ochi/parallax";
import { InstagramIcon } from "@/components/instagram-icon";
import { CopyLinkButton } from "@/components/copy-link-button";
import { MAIN_ORIGIN } from "@/lib/domains";

const CONTACT_TITLE = "Contact & Chapter Desk | ACM Student Chapter — UET NC";
const CONTACT_DESCRIPTION =
  "Reach ACM Student Chapter — UET New Campus (KSK) for Gamathon registrations, sponsorships, workshops, and brand inquiries, or connect with key 2026–27 chapter officers.";

export const metadata: Metadata = {
  title: CONTACT_TITLE,
  description: CONTACT_DESCRIPTION,
  alternates: {
    canonical: `${MAIN_ORIGIN}/contact`,
  },
  openGraph: {
    title: CONTACT_TITLE,
    description: CONTACT_DESCRIPTION,
    url: `${MAIN_ORIGIN}/contact`,
  },
  twitter: {
    card: "summary_large_image",
    title: CONTACT_TITLE,
    description: CONTACT_DESCRIPTION,
  },
};

export default async function ContactPage() {
  const hierarchy = await getHierarchyData();
  const keyContactOfficers = buildKeyContactOfficers(hierarchy.positions);

  return (
    <div className="min-h-screen flex flex-col bg-[#111111] text-[#F1F1F1]">
      <OchiNavbar />

      <main className="flex-1">
        {/* Ochi Contact Hero */}
        <section className="relative z-0 w-full pt-28 md:pt-36 pb-6 ochi-px overflow-hidden">
          <OchiParallax from="0%" to="16%" offset={["start start", "end start"]}>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[rgba(241,241,241,0.22)] pb-10">
              <div>
                <h1 className="ochi-heading text-[#F1F1F1]">
                  <span className="flex items-center gap-3 flex-wrap">
                    <span className="inline-flex overflow-hidden rounded-[10px] shrink-0">
                      <Image
                        src="/gallery/Orientation_14.webp"
                        alt="ACM UET New Campus full-house orientation session"
                        width={160}
                        height={100}
                        priority
                        className="w-[74px] h-[46px] sm:w-[106px] sm:h-[66px] md:w-[132px] md:h-[82px] object-cover"
                      />
                    </span>
                    <span>let&apos;s start</span>
                  </span>
                  <span className="block">a conversation</span>
                </h1>
                <p className="mt-5 ochi-paragraph text-[#A3A3A3]">
                  Fill the form below to route directly to our {hierarchy.meta.term} office
                  holders:
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <CopyLinkButton path="/contact" label="Copy Contact Link" />
                <Link
                  href="/hierarchy"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[rgba(241,241,241,0.3)] bg-[#181818] px-4 text-xs font-bold text-[#F1F1F1] hover:border-[#FF6B1A]"
                >
                  <span>All {hierarchy.positions.length} Officers</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </OchiParallax>
        </section>

        {/* Conversational Inquiry Form Wired to POST /api/contact */}
        <OchiContactForm positions={hierarchy.positions} />

        {/* Key Chapter Points of Contact (Real 2026-27 Officers) */}
        <section
          aria-labelledby="officers-contact-heading"
          className="ochi-px py-14 border-t border-[rgba(241,241,241,0.22)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2
                id="officers-contact-heading"
                className="ochi-subheading text-[#F1F1F1]"
              >
                Key chapter officers
              </h2>
              <p className="mt-2 ochi-small text-[#A3A3A3]">
                Term {hierarchy.meta.term} direct desk leads at UET New
                Campus (KSK).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {keyContactOfficers.map(({ officer, contactScope }) => {
              const handleHref =
                officer.contact.instagram || hierarchy.meta.instagram;
              const hasPersonalHandle = Boolean(officer.contact.instagram);
              return (
                <article
                  key={officer.id}
                  className="flex flex-col justify-between gap-5 rounded-[14px] border border-[rgba(241,241,241,0.18)] bg-[#181818] p-5 transition-colors hover:border-[rgba(241,241,241,0.36)]"
                >
                  <div className="flex items-start gap-4">
                    <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-[10px] border border-white/15 bg-[#111111]">
                      <Image
                        src={officer.picture}
                        alt={`${officer.name}, ${officer.title}`}
                        fill
                        sizes="80px"
                        className="object-cover object-top"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-founders uppercase text-2xl text-[#F1F1F1] leading-none">
                        {officer.name}
                      </h3>
                      <p className="mt-1.5 text-xs font-bold text-[#FF6B1A]">
                        {officer.title}
                      </p>
                      <p className="mt-2 text-xs text-[#A3A3A3] leading-relaxed">
                        {contactScope}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-white/10 pt-3.5 text-xs">
                    {(officer.contact.email || officer.contact.phone) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {officer.contact.email && (
                          <a
                            href={`mailto:${officer.contact.email}`}
                            className="inline-flex items-center gap-1.5 font-mono font-medium text-[#D4D4D4] hover:text-[#FF6B1A] transition-colors break-all"
                          >
                            <Mail
                              className="h-3.5 w-3.5 shrink-0 text-[#FF6B1A]"
                              aria-hidden="true"
                            />
                            <span>{officer.contact.email}</span>
                          </a>
                        )}
                        {officer.contact.phone && (
                          <a
                            href={formatPhoneHref(officer.contact.phone)}
                            className="inline-flex items-center gap-1.5 font-mono font-semibold tabular-data text-[#F1F1F1] hover:text-[#FF6B1A] transition-colors"
                          >
                            <Phone
                              className="h-3.5 w-3.5 shrink-0 text-[#FF6B1A]"
                              aria-hidden="true"
                            />
                            <span>{officer.contact.phone}</span>
                          </a>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[#787878] font-medium">
                        {officer.department || "Executive Council"}
                      </span>
                      <a
                        href={handleHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-bold text-[#F1F1F1] hover:text-[#FF6B1A]"
                      >
                        <InstagramIcon
                          className="h-3.5 w-3.5 text-[#FF6B1A]"
                          aria-hidden="true"
                        />
                        <span>
                          {hasPersonalHandle ? "Instagram" : "@acmuetnewcampus"}
                        </span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <OchiContactFaq />
        <OchiContactSocials
          primaryCta={{ href: "/join", label: "Join ACM Society" }}
          secondaryCta={{ href: "/events", label: "Explore Events" }}
        />
      </main>

      <OchiFooter />
    </div>
  );
}
