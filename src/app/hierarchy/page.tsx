import type { Metadata } from "next";
import { HierarchySection } from "@/components/hierarchy-section";
import { OchiNavbar } from "@/components/ochi/navbar";
import { OchiMarquee } from "@/components/ochi/marquee";
import { OchiReady } from "@/components/ochi/ready";
import { OchiFooter } from "@/components/ochi/footer";
import { MAIN_ORIGIN } from "@/lib/domains";
import { getHierarchyData } from "@/lib/hierarchy-config";

export const metadata: Metadata = {
  title: "Chapter Hierarchy | ACM Student Chapter — UET NC",
  description:
    "Interactive 3D credential showcase for the elected officers across Executive, Tech Wing, and Non-Tech Wing of ACM Student Chapter — UET New Campus.",
  alternates: {
    canonical: `${MAIN_ORIGIN}/hierarchy`,
  },
  openGraph: {
    title: "Chapter Hierarchy | ACM UET NC",
    description:
      "Meet the elected officers across Executive, Tech Wing, and Non-Tech Wing of ACM UET New Campus.",
    url: `${MAIN_ORIGIN}/hierarchy`,
  },
};

export default async function HierarchyPage() {
  const data = await getHierarchyData();

  return (
    <div className="min-h-screen flex flex-col bg-[#111111] text-[#F1F1F1]">
      <OchiNavbar />

      <main className="flex-1 pt-[72px]">
        <HierarchySection data={data} />
        <OchiMarquee
          title={`${data.positions.length} officers · ${data.wings.length} wings`}
        />
        <OchiReady
          phrases={["Ready", "to lead", "with us?"]}
          primaryCta={{ href: "/join", title: "join acm society", variant: "dark" }}
          secondaryCta={{ href: "/contact", title: "talk to the cabinet", variant: "outline-dark" }}
        />
      </main>

      <OchiFooter />
    </div>
  );
}
