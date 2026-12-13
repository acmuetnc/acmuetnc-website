import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Climate_Crisis, Montserrat, Pacifico } from "next/font/google";
import { GamathonChrome } from "@/components/gamathon/gamathon-chrome";
import { GamathonFooter } from "@/components/gamathon/gamathon-footer";
import { OchiNavbar } from "@/components/ochi/navbar";
import { GAMATHON_ORIGIN } from "@/lib/domains";
import { GAMATHON_KEYWORDS } from "@/lib/seo";

export const viewport: Viewport = {
  themeColor: "#24196b",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(GAMATHON_ORIGIN),
  keywords: GAMATHON_KEYWORDS,
  openGraph: {
    type: "website",
    locale: "en_PK",
    siteName: "Gamathon 4.0 — ACM UET New Campus",
    url: `${GAMATHON_ORIGIN}/`,
  },
  twitter: {
    card: "summary_large_image",
  },
};

const climateCrisis = Climate_Crisis({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-climate-crisis",
  display: "swap",
});

const pacifico = Pacifico({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-gamathon-script",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-gamathon-sans",
  display: "swap",
});

export default function GamathonLayout({
  children,
}: LayoutProps<"/gamathon">) {
  const navbar = <OchiNavbar isGamathonSurface />;
  const footer = <GamathonFooter />;

  return (
    <div
      className={`${climateCrisis.variable} ${pacifico.variable} ${montserrat.variable} gamathon-arena-scope gamathon-grid-bg min-h-screen flex flex-col relative`}
    >
      <Suspense
        fallback={
          <>
            {navbar}
            <div className="relative z-10 flex-1 flex flex-col pt-[68px] lg:pt-[74px]">
              {children}
            </div>
            {footer}
          </>
        }
      >
        <GamathonChrome navbar={navbar} footer={footer}>
          {children}
        </GamathonChrome>
      </Suspense>
    </div>
  );
}
