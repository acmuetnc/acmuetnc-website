import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { OchiNavbar } from "@/components/ochi/navbar";
import { OchiJoinForm } from "@/components/ochi/join-form";
import { OchiContactFaq } from "@/components/ochi/contact-faq";
import { OchiContactSocials } from "@/components/ochi/contact-socials";
import { OchiFooter } from "@/components/ochi/footer";
import { OchiParallax } from "@/components/ochi/parallax";
import { CopyLinkButton } from "@/components/copy-link-button";
import { MAIN_ORIGIN } from "@/lib/domains";
import { getHierarchyData } from "@/lib/hierarchy-config";

const JOIN_TITLE = "Join ACM Society | ACM Student Chapter — UET NC";
const JOIN_DESCRIPTION =
  "Apply to join ACM Student Chapter — UET New Campus (Term 2026–27) across Tech Wing, Non-Tech Wing, Creative Media, or PR & Sponsorship.";

export const metadata: Metadata = {
  title: JOIN_TITLE,
  description: JOIN_DESCRIPTION,
  alternates: {
    canonical: `${MAIN_ORIGIN}/join`,
  },
  openGraph: {
    title: JOIN_TITLE,
    description: JOIN_DESCRIPTION,
    url: `${MAIN_ORIGIN}/join`,
  },
  twitter: {
    card: "summary_large_image",
    title: JOIN_TITLE,
    description: JOIN_DESCRIPTION,
  },
};

export default async function JoinSocietyPage() {
  const hierarchy = await getHierarchyData();

  return (
    <div className="min-h-screen flex flex-col bg-[#111111] text-[#F1F1F1]">
      <OchiNavbar />

      <main className="flex-1">
        {/* Ochi Join Hero (matches Contact page structure) */}
        <section className="relative z-0 w-full pt-28 md:pt-36 pb-6 ochi-px overflow-hidden">
          <OchiParallax from="0%" to="16%" offset={["start start", "end start"]}>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[rgba(241,241,241,0.22)] pb-10">
              <div>
                <h1 className="ochi-heading text-[#F1F1F1]">
                  <span className="flex items-center gap-3 flex-wrap">
                    <span className="inline-flex overflow-hidden rounded-[10px] shrink-0">
                      <Image
                        src="/gallery/Activities_02.webp"
                        alt="ACM UET New Campus members collaborating during a chapter activity"
                        width={160}
                        height={100}
                        priority
                        className="w-[74px] h-[46px] sm:w-[106px] sm:h-[66px] md:w-[132px] md:h-[82px] object-cover"
                      />
                    </span>
                    <span>join the</span>
                  </span>
                  <span className="block">acm society</span>
                </h1>
                <p className="mt-5 ochi-paragraph text-[#A3A3A3] max-w-2xl">
                  Apply for Term {hierarchy.meta.term} and help run hackathons, robotics
                  workshops, Gamathon 4.0 arenas, and creative media at UET New
                  Campus (KSK).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <CopyLinkButton path="/join" label="Copy Join Link" />
                <Link
                  href="/contact"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[rgba(241,241,241,0.3)] bg-[#181818] px-4 text-xs font-bold text-[#F1F1F1] hover:border-[#FF6B1A]"
                >
                  <span>Contact Chapter</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </OchiParallax>
        </section>

        {/* Join form (mirrors contact page form section) */}
        <OchiJoinForm
          positions={hierarchy.positions}
          term={hierarchy.meta.term}
        />

        <OchiContactFaq />
        <OchiContactSocials
          phrases={["Take", "your seat", "with us."]}
          primaryCta={{ href: "/events", label: "Explore Events" }}
          secondaryCta={{ href: "/contact", label: "Contact the Chapter" }}
        />
      </main>

      <OchiFooter />
    </div>
  );
}
