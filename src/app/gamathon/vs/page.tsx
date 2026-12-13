import type { Metadata } from "next";
import { Barlow_Condensed } from "next/font/google";
import { Suspense } from "react";
import { VsArenaClient } from "@/components/gamathon/vs/vs-arena-client";
import { GAMATHON_ORIGIN } from "@/lib/domains";
import { getGamathonConfig } from "@/lib/gamathon-config";

const condensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: "900",
  style: "italic",
  variable: "--font-vs-condensed",
  display: "swap",
});

const VS_TITLE = "Pre-Match Face-Off Stage | Gamathon 4.0 — ACM UET NC";
const VS_DESCRIPTION =
  "Live Player vs Player pre-match broadcast face-off screen for Gamathon 4.0 tournaments at ACM UET New Campus.";

export const metadata: Metadata = {
  title: VS_TITLE,
  description: VS_DESCRIPTION,
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: `${GAMATHON_ORIGIN}/vs`,
  },
  openGraph: {
    title: VS_TITLE,
    description: VS_DESCRIPTION,
    url: `${GAMATHON_ORIGIN}/vs`,
  },
};

function VsStageFallback() {
  return (
    <div className="flex h-svh w-full items-center justify-center bg-[#120b3b] text-white">
      <span className="gamathon-climate gamathon-vs-mark text-6xl uppercase">
        VS
      </span>
    </div>
  );
}

export default async function GamathonVsPage() {
  const config = await getGamathonConfig();

  return (
    <div className={condensed.variable}>
      <Suspense fallback={<VsStageFallback />}>
        <VsArenaClient
          eventInfo={config.eventInfo}
          tournaments={config.tournaments}
        />
      </Suspense>
    </div>
  );
}
