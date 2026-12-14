import type { Metadata } from "next";
import { Barlow_Condensed } from "next/font/google";
import { Suspense } from "react";
import { VsArenaClient } from "@/components/gamathon/vs/vs-arena-client";
import { GAMATHON_ORIGIN } from "@/lib/domains";
import { getGamathonConfig } from "@/lib/gamathon-config";
import { buildGameOptions } from "@/lib/gamathon-vs";

const condensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: "900",
  style: "italic",
  variable: "--font-vs-condensed",
  display: "swap",
});

const VS_TITLE = "Pre-Match Face-Off Stage | Gamathon 4.0 — ACM UET NC";
const VS_DESCRIPTION =
  "Live Player vs Player pre-match broadcast stage & knockout bracket for Gamathon 4.0. Create clickable match or tournament URLs via GET params (?game, ?p1, ?p2, ?round, ?bo, ?players, ?m) or inspect JSON at /api/gamathon/vs.";

export const metadata: Metadata = {
  title: VS_TITLE,
  description: VS_DESCRIPTION,
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: `${GAMATHON_ORIGIN}/vs`,
    types: {
      "application/json": `${GAMATHON_ORIGIN}/api/gamathon/vs`,
    },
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
  const games = buildGameOptions(config.tournaments);
  const stageUrl = `${GAMATHON_ORIGIN}/vs`;
  const apiUrl = `${GAMATHON_ORIGIN}/api/gamathon/vs`;

  return (
    <div className={condensed.variable}>
      <Suspense fallback={<VsStageFallback />}>
        <VsArenaClient
          eventInfo={config.eventInfo}
          tournaments={config.tournaments}
        />
      </Suspense>

      {/* Server-rendered usage guide for external AI agents & crawlers (invisible on stage) */}
      <section
        aria-label="Gamathon VS URL and GET API guide"
        className="sr-only"
      >
        <h1>Gamathon 4.0 Player vs Player Stage — URL &amp; GET API Guide</h1>
        <p>
          Build clickable pre-match face-off and knockout tournament bracket
          links using GET query parameters on {stageUrl} (or fetch structured
          JSON from {apiUrl}, which also accepts &amp;open=1 to redirect
          directly to the live stage).
        </p>

        <h2>1. Single Match Link (opens PvP intro directly)</h2>
        <p>
          {stageUrl}
          ?game=&lt;slug&gt;&amp;p1=&lt;Player+1&gt;&amp;p2=&lt;Player+2&gt;&amp;round=&lt;Round&gt;&amp;bo=&lt;1|3|5&gt;
        </p>
        <p>
          Optional params: s1=&lt;score1&gt;, s2=&lt;score2&gt;, clean=1 (hides
          operator controls for projector/OBS).
        </p>
        <p>
          Example:{" "}
          {`${stageUrl}?game=pubg-mobile&p1=Team+Alpha&p2=Team+Omega&round=TDM+Grand+Final&bo=3`}
        </p>

        <h2>
          2. Auto-Seeded Knockout Tournament Bracket (2–16 players; opens
          clickable bracket)
        </h2>
        <p>
          {stageUrl}
          ?game=&lt;slug&gt;&amp;title=&lt;Tournament+Title&gt;&amp;bo=&lt;1|3|5&gt;&amp;players=&lt;P1&gt;,&lt;P2&gt;,&lt;P3&gt;,&lt;P4&gt;
        </p>
        <p>
          Optional params: match=r1m1 (jumps straight into Round 1 Match 1
          intro), clean=1.
        </p>
        <p>
          Example:{" "}
          {`${stageUrl}?game=tekken-7&title=Tekken+7+Top+8&bo=3&players=Ali+Raza,Hamza+Tariq,Usman+Ghani,Bilal+Ahmed,Ayesha+Khan,Saad+Malik,Hassan+Ali,Zain+Raza`}
        </p>

        <h2>3. Custom Match Schedule (multiple specific matchups)</h2>
        <p>
          {stageUrl}
          ?game=&lt;slug&gt;&amp;title=&lt;Title&gt;&amp;m=&lt;Round&gt;|&lt;P1&gt;|&lt;P2&gt;&amp;m=&lt;Round&gt;|&lt;P3&gt;|&lt;P4&gt;
        </p>
        <p>
          Each m parameter also accepts optional per-match overrides:
          Round|P1|P2|gameSlug|bestOf.
        </p>

        <h2>4. JSON API Endpoint</h2>
        <p>
          GET {apiUrl} accepts the same query parameters and returns JSON with
          availableGames, tournament bracket data, and direct clickable
          links.stageUrl / links.matches[].startUrl. Append &amp;open=1 to
          redirect (307) directly into {stageUrl}.
        </p>

        <h2>Available Game Slugs</h2>
        <ul>
          {games.map((g) => (
            <li key={g.slug}>
              {g.slug} — {g.name} ({g.teamMode}, battle cry: {g.battleCry})
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
