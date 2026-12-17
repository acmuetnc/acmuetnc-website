import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { OchiPageTransition } from "@/components/ochi/page-transition";
import { SmoothScroll } from "@/components/ochi/smooth-scroll";
import { SupabaseRecoveryRedirect } from "@/components/supabase-recovery-redirect";
import { MAIN_ORIGIN } from "@/lib/domains";
import {
  DEFAULT_KEYWORDS,
  SITE_NAME,
  SITE_SHORT_NAME,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
  serializeJsonLd,
} from "@/lib/seo";
import "./globals.css";

const foundersGrotesk = localFont({
  src: "./fonts/FoundersGrotesk.woff",
  variable: "--font-founders",
  display: "swap",
});

const neueMontreal = localFont({
  src: "./fonts/NeueMontreal.woff",
  variable: "--font-neue",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const DEFAULT_TITLE =
  "ACM Student Chapter — UET New Campus | Gamathon 4.0 & Chapter Hub";
const DEFAULT_DESCRIPTION =
  "Official platform of ACM Student Chapter at UET Lahore — New Campus (KSK), Term 2026–27. Register for Gamathon 4.0, explore chapter events, meet our 24-member hierarchy, and join our student wings.";

export const viewport: Viewport = {
  themeColor: "#111111",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(MAIN_ORIGIN),
  title: {
    default: DEFAULT_TITLE,
    template: "%s",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_SHORT_NAME,
  keywords: DEFAULT_KEYWORDS,
  authors: [{ name: SITE_NAME, url: MAIN_ORIGIN }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "technology",
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: MAIN_ORIGIN,
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${foundersGrotesk.variable} ${neueMontreal.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#111111] text-[#F1F1F1]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildOrganizationJsonLd()),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildWebsiteJsonLd()),
          }}
        />
        <SupabaseRecoveryRedirect />
        <SmoothScroll />
        <OchiPageTransition />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
