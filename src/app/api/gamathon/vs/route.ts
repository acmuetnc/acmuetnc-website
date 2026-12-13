import { NextResponse, type NextRequest } from "next/server";
import { getGamathonConfig } from "@/lib/gamathon-config";
import {
  buildGameOptions,
  buildMatchShareQuery,
  buildTournamentShareQuery,
  parseTournamentFromParams,
  resolveGameOption,
  resolveMatchByIdOrIndex,
} from "@/lib/gamathon-vs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/gamathon/vs
 *
 * AI-friendly GET endpoint that builds a single PvP match or a full knockout
 * tournament bracket and returns direct clickable launch URLs (or redirects
 * directly to `/gamathon/vs` when `&open=1` or `&redirect=1` is passed).
 */
export async function GET(request: NextRequest) {
  const config = await getGamathonConfig();
  const games = buildGameOptions(config.tournaments);
  const params = request.nextUrl.searchParams;

  const parsed = parseTournamentFromParams(params, games);
  const { tournament, requestedMatchId, view, cleanStage, fromQuery } = parsed;

  const origin = request.nextUrl.origin;
  const stageBase = `${origin}/gamathon/vs`;

  // If the caller asked to open/redirect directly into the live stage, 307 redirect cleanly
  if (params.get("open") === "1" || params.get("redirect") === "1") {
    const forward = new URLSearchParams(params);
    forward.delete("open");
    forward.delete("redirect");
    const target = `${stageBase}${forward.toString() ? `?${forward.toString()}` : ""}`;
    return NextResponse.redirect(target, 307);
  }

  const activeMatch = resolveMatchByIdOrIndex(
    tournament.matches,
    requestedMatchId
  );
  const activeGame = resolveGameOption(games, activeMatch.gameSlug);

  const bracketQuery = buildTournamentShareQuery(tournament, { cleanStage });
  const cleanBracketQuery = buildTournamentShareQuery(tournament, {
    cleanStage: true,
  });

  const matchLinks = tournament.matches.map((m) => {
    const mGame = resolveGameOption(games, m.gameSlug);
    const startQs =
      tournament.matches.length > 1
        ? buildTournamentShareQuery(tournament, { matchId: m.id })
        : buildMatchShareQuery(m, false);
    const cleanStartQs =
      tournament.matches.length > 1
        ? buildTournamentShareQuery(tournament, {
            matchId: m.id,
            cleanStage: true,
          })
        : buildMatchShareQuery(m, true);

    return {
      id: m.id,
      round: m.round,
      game: mGame.name,
      gameSlug: mGame.slug,
      bestOf: m.bestOf,
      p1: m.p1.name,
      p2: m.p2.name,
      score1: m.score1,
      score2: m.score2,
      status: m.status,
      startUrl: `${stageBase}?${startQs}`,
      cleanStartUrl: `${stageBase}?${cleanStartQs}`,
    };
  });

  const defaultGameSlug = games[0]?.slug ?? "tekken-7";

  return NextResponse.json(
    {
      ok: true,
      fromQuery,
      view,
      cleanStage,
      event: {
        name: "Gamathon 4.0 — ACM UET New Campus",
        venue:
          config.eventInfo.shortVenue ||
          config.eventInfo.venue ||
          "Dept. of CS · UET New Campus",
        dateLabel: config.eventInfo.dateLabel,
      },
      tournament,
      activeMatch: {
        ...activeMatch,
        game: activeGame,
      },
      links: {
        stageUrl: `${stageBase}?${bracketQuery}`,
        cleanStageUrl: `${stageBase}?${cleanBracketQuery}`,
        matches: matchLinks,
      },
      availableGames: games.map((g) => ({
        slug: g.slug,
        name: g.name,
        teamMode: g.teamMode,
        battleCry: g.battleCry,
      })),
      apiUsage: {
        singleMatch: `${stageBase}?game=${defaultGameSlug}&p1=Ali+Raza&p2=Hamza+Tariq&round=Grand+Final&bo=3`,
        knockoutBracket: `${stageBase}?game=${defaultGameSlug}&title=Gamathon+Championship&bo=3&players=Ali+Raza,Hamza+Tariq,Usman+Ghani,Bilal+Ahmed,Ayesha+Khan,Saad+Malik,Hassan+Ali,Zain+Raza`,
        customMatchSlate: `${stageBase}?game=${defaultGameSlug}&title=Main+Stage+Schedule&m=Quarter-Final|Ali+Raza|Hamza+Tariq&m=Semi-Final|Usman+Ghani|Bilal+Ahmed`,
        jsonApiDirectOpen: `${origin}/api/gamathon/vs?game=${defaultGameSlug}&p1=Ali+Raza&p2=Hamza+Tariq&open=1`,
      },
    },
    { headers: CORS_HEADERS }
  );
}
