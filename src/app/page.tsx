import type { Metadata } from "next";
import { OchiNavbar } from "@/components/ochi/navbar";
import { OchiHomeHero } from "@/components/ochi/home-hero";
import { OchiMarquee } from "@/components/ochi/marquee";
import { OchiHomeAbout } from "@/components/ochi/home-about";
import { OchiEyesStage } from "@/components/ochi/eyes-stage";
import { OchiFeaturedEvents } from "@/components/ochi/featured-events";
import { OchiCabinetAndCards } from "@/components/ochi/cabinet-accordion";
import { OchiReady } from "@/components/ochi/ready";
import { OchiFooter } from "@/components/ochi/footer";
import { MAIN_ORIGIN } from "@/lib/domains";
import { getHierarchyData } from "@/lib/hierarchy-config";

export const metadata: Metadata = {
  alternates: {
    canonical: `${MAIN_ORIGIN}/`,
  },
};

export default async function HomePage() {
  const hierarchy = await getHierarchyData();

  return (
    <div className="min-h-screen flex flex-col bg-[#111111] text-[#F1F1F1]">
      <OchiNavbar />

      <main className="flex-1">
        <OchiHomeHero />
        <OchiMarquee title="we are acm uet nc" />
        <OchiHomeAbout
          term={hierarchy.meta.term}
          totalPositions={hierarchy.positions.length}
          instagramUrl={hierarchy.meta.instagram}
        />
        <OchiEyesStage />
        <OchiFeaturedEvents />
        <OchiCabinetAndCards positions={hierarchy.positions} />
        <OchiReady
          phrases={["Ready", "to build", "with us?"]}
          primaryCta={{ href: "/join", title: "join acm society", variant: "dark" }}
          secondaryCta={{ href: "/events", title: "explore events", variant: "outline-dark" }}
        />
      </main>

      <OchiFooter />
    </div>
  );
}
