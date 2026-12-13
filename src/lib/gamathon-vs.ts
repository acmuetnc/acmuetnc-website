import type { ChapterEvent, RegistrationMode } from "@/data/events";

export interface VsGameOption {
  id: string;
  slug: string;
  name: string;
  image: string;
  accentHex: string;
  teamMode: RegistrationMode;
  battleCry: string;
}

export interface Combatant {
  name: string;
  photoUrl: string | null;
  seed?: string;
  tag?: string;
}

export type MatchStatus = "pending" | "ready" | "live" | "completed";

export interface TournamentMatch {
  id: string;
  roundIndex: number;
  slotIndex: number;
  round: string;
  gameSlug: string;
  bestOf: number;
  p1: Combatant;
  p2: Combatant;
  score1: number;
  score2: number;
  winner: "p1" | "p2" | null;
  status: MatchStatus;
  nextMatchId?: string | null;
  nextSlot?: "p1" | "p2" | null;
}

export interface TournamentState {
  id: string;
  title: string;
  gameSlug: string;
  bestOf: number;
  mode: "single" | "bracket" | "list";
  matches: TournamentMatch[];
  champion: string | null;
}

export type StagePhase = "intro" | "lockup" | "countdown" | "live";

export const ROUND_PRESETS = [
  "Grand Final",
  "Semi-Final",
  "Quarter-Final",
  "Round of 16",
  "Round 1",
  "Showmatch",
] as const;

export const BEST_OF_OPTIONS = [1, 3, 5] as const;

export function inferBattleCry(gameName: string): string {
  const n = gameName.toLowerCase();
  if (n.includes("tekken") || n.includes("mortal") || n.includes("street")) {
    return "FIGHT!";
  }
  if (n.includes("fifa") || n.includes("fc ") || n.includes("efootball")) {
    return "KICK OFF!";
  }
  if (n.includes("blur") || n.includes("nfs") || n.includes("race")) {
    return "RACE!";
  }
  if (n.includes("pubg") || n.includes("valorant") || n.includes("cs")) {
    return "DROP IN!";
  }
  if (n.includes("tennis") || n.includes("badminton")) {
    return "SERVE!";
  }
  if (n.includes("chess")) {
    return "PLAY!";
  }
  if (n.includes("ludo")) {
    return "ROLL!";
  }
  if (n.includes("dart")) {
    return "THROW!";
  }
  return "PLAY!";
}

export const FALLBACK_VS_GAMES: VsGameOption[] = [
  {
    id: "gamathon-tekken-7",
    slug: "tekken-7",
    name: "Tekken 7",
    image: "/gamathon/covers/tekken-7.jpg",
    accentHex: "#FF2E88",
    teamMode: "solo",
    battleCry: "FIGHT!",
  },
  {
    id: "gamathon-fifa",
    slug: "fifa",
    name: "FIFA",
    image: "/gamathon/covers/fifa.jpg",
    accentHex: "#3B82F6",
    teamMode: "solo",
    battleCry: "KICK OFF!",
  },
  {
    id: "gamathon-chess",
    slug: "chess",
    name: "Chess",
    image: "/gamathon/covers/chess.jpg",
    accentHex: "#A855F7",
    teamMode: "solo",
    battleCry: "PLAY!",
  },
  {
    id: "gamathon-table-tennis",
    slug: "table-tennis",
    name: "Table Tennis",
    image: "/gamathon/covers/table-tennis.jpg",
    accentHex: "#F59E0B",
    teamMode: "solo",
    battleCry: "SERVE!",
  },
  {
    id: "gamathon-blur",
    slug: "blur",
    name: "Blur",
    image: "/gamathon/covers/blur.jpg",
    accentHex: "#EC4899",
    teamMode: "solo",
    battleCry: "RACE!",
  },
  {
    id: "gamathon-ludo",
    slug: "ludo",
    name: "Ludo",
    image: "/gamathon/covers/ludo.jpg",
    accentHex: "#10B981",
    teamMode: "solo",
    battleCry: "ROLL!",
  },
  {
    id: "gamathon-pubg-mobile",
    slug: "pubg-mobile",
    name: "PUBG Mobile",
    image: "/gamathon/covers/pubg-squad.jpg",
    accentHex: "#FF6B1A",
    teamMode: "squad",
    battleCry: "DROP IN!",
  },
  {
    id: "gamathon-dart",
    slug: "dart",
    name: "Dart",
    image: "/gamathon/covers/dart.jpg",
    accentHex: "#E11D48",
    teamMode: "solo",
    battleCry: "THROW!",
  },
];

export function buildGameOptions(tournaments: ChapterEvent[]): VsGameOption[] {
  if (!tournaments || tournaments.length === 0) {
    return FALLBACK_VS_GAMES;
  }

  return tournaments.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.shortName || t.name,
    image: t.image || "/gamathon/covers/tekken-7.jpg",
    accentHex: t.accentHex || "#FF2E88",
    teamMode: t.teamMode,
    battleCry: inferBattleCry(t.name),
  }));
}

export function resolveGameOption(
  games: VsGameOption[],
  requested?: string | null
): VsGameOption {
  const clean = requested?.trim().toLowerCase() ?? "";
  if (clean) {
    const exact = games.find(
      (g) =>
        g.slug.toLowerCase() === clean ||
        g.name.toLowerCase() === clean ||
        g.id.toLowerCase() === clean
    );
    if (exact) return exact;
    const partial = games.find(
      (g) =>
        g.slug.toLowerCase().includes(clean) ||
        g.name.toLowerCase().includes(clean)
    );
    if (partial) return partial;
  }
  return (
    games.find((g) => g.slug.includes("tekken")) ??
    games[0] ??
    FALLBACK_VS_GAMES[0]
  );
}

export function getMonogram(name: string): string {
  const clean = name.trim();
  if (!clean || clean.toUpperCase() === "TBD" || clean.toUpperCase() === "BYE") {
    return "?";
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function clampBestOf(raw: unknown, fallback = 3): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  if (n <= 1) return 1;
  if (n <= 3) return 3;
  return 5;
}

function clampScore(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(9, Math.floor(n));
}

function roundNameForMatches(matchesInRound: number): string {
  if (matchesInRound <= 1) return "Grand Final";
  if (matchesInRound === 2) return "Semi-Final";
  if (matchesInRound === 4) return "Quarter-Final";
  if (matchesInRound === 8) return "Round of 16";
  return `Round of ${matchesInRound * 2}`;
}

export function isNamedPlayer(name: string | undefined | null): boolean {
  const clean = (name ?? "").trim().toUpperCase();
  return Boolean(clean && clean !== "TBD" && clean !== "BYE");
}

function computeStatus(m: TournamentMatch): MatchStatus {
  if (m.winner) return "completed";
  if (isNamedPlayer(m.p1.name) && isNamedPlayer(m.p2.name)) return "ready";
  return "pending";
}

/**
 * Builds a complete single-elimination tournament bracket from 2–16 player names,
 * auto-advancing any BYE slots cleanly so every opening match is playable immediately.
 */
export function buildKnockoutBracket(opts: {
  title?: string;
  gameSlug: string;
  bestOf?: number;
  players: string[];
}): TournamentState {
  const cleanPlayers = opts.players
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 16);

  const bestOf = clampBestOf(opts.bestOf ?? 3, 3);
  const count = Math.max(2, cleanPlayers.length);

  let bracketSize = 2;
  while (bracketSize < count && bracketSize < 16) {
    bracketSize *= 2;
  }

  const totalRounds = Math.round(Math.log2(bracketSize));
  const padded: string[] = [...cleanPlayers];
  while (padded.length < bracketSize) {
    padded.push("BYE");
  }

  const rounds: TournamentMatch[][] = [];

  for (let r = 0; r < totalRounds; r++) {
    const matchCount = bracketSize / Math.pow(2, r + 1);
    const roundLabel = roundNameForMatches(matchCount);
    const list: TournamentMatch[] = [];

    for (let s = 0; s < matchCount; s++) {
      const id = `r${r + 1}m${s + 1}`;
      const p1Name = r === 0 ? padded[s * 2] ?? "TBD" : "TBD";
      const p2Name = r === 0 ? padded[s * 2 + 1] ?? "TBD" : "TBD";

      const p1Seed = r === 0 && p1Name !== "BYE" ? `#${s * 2 + 1}` : undefined;
      const p2Seed = r === 0 && p2Name !== "BYE" ? `#${s * 2 + 2}` : undefined;

      const match: TournamentMatch = {
        id,
        roundIndex: r,
        slotIndex: s,
        round: roundLabel,
        gameSlug: opts.gameSlug,
        bestOf,
        p1: { name: p1Name, photoUrl: null, seed: p1Seed },
        p2: { name: p2Name, photoUrl: null, seed: p2Seed },
        score1: 0,
        score2: 0,
        winner: null,
        status: "pending",
        nextMatchId:
          r < totalRounds - 1 ? `r${r + 2}m${Math.floor(s / 2) + 1}` : null,
        nextSlot: r < totalRounds - 1 ? (s % 2 === 0 ? "p1" : "p2") : null,
      };
      match.status = computeStatus(match);
      list.push(match);
    }
    rounds.push(list);
  }

  let state: TournamentState = {
    id: `t-${Date.now().toString(36)}`,
    title: opts.title?.trim() || "Gamathon 4.0 Championship",
    gameSlug: opts.gameSlug,
    bestOf,
    mode: bracketSize === 2 ? "single" : "bracket",
    matches: rounds.flat(),
    champion: null,
  };

  // Auto-advance any round-1 BYEs
  for (const m of state.matches) {
    if (m.roundIndex !== 0) continue;
    const p1Bye = m.p1.name.toUpperCase() === "BYE";
    const p2Bye = m.p2.name.toUpperCase() === "BYE";
    if (p1Bye && !p2Bye) {
      state = recordMatchWinner(state, m.id, "p2");
    } else if (p2Bye && !p1Bye) {
      state = recordMatchWinner(state, m.id, "p1");
    }
  }

  return state;
}

/**
 * Advances a match winner into the linked next round slot (or crowns the Champion).
 */
export function recordMatchWinner(
  tournament: TournamentState,
  matchId: string,
  winner: "p1" | "p2"
): TournamentState {
  const target = tournament.matches.find((m) => m.id === matchId);
  if (!target) return tournament;

  const winningCombatant = winner === "p1" ? target.p1 : target.p2;
  const neededWins = Math.ceil(target.bestOf / 2);

  const nextMatches = tournament.matches.map((m) => {
    if (m.id === matchId) {
      const score1 =
        winner === "p1" ? Math.max(m.score1, neededWins) : m.score1;
      const score2 =
        winner === "p2" ? Math.max(m.score2, neededWins) : m.score2;
      return {
        ...m,
        score1,
        score2,
        winner,
        status: "completed" as const,
      };
    }

    if (target.nextMatchId && m.id === target.nextMatchId && target.nextSlot) {
      const updated: TournamentMatch = {
        ...m,
        [target.nextSlot]: {
          name: winningCombatant.name,
          photoUrl: winningCombatant.photoUrl,
          seed: winningCombatant.seed,
          tag: winningCombatant.tag,
        },
        winner: null,
        score1: 0,
        score2: 0,
      };
      updated.status = computeStatus(updated);
      return updated;
    }

    return m;
  });

  const isFinal = !target.nextMatchId;
  return {
    ...tournament,
    matches: nextMatches,
    champion: isFinal ? winningCombatant.name : tournament.champion,
  };
}

export function createDefaultTournament(games: VsGameOption[]): TournamentState {
  const tekken = resolveGameOption(games, "tekken-7");
  return {
    id: "default-match",
    title: "Gamathon 4.0 Championship",
    gameSlug: tekken.slug,
    bestOf: 3,
    mode: "single",
    champion: null,
    matches: [
      {
        id: "m1",
        roundIndex: 0,
        slotIndex: 0,
        round: "Grand Final",
        gameSlug: tekken.slug,
        bestOf: 3,
        p1: { name: "Ali Raza", photoUrl: null, seed: "#1" },
        p2: { name: "Hamza Tariq", photoUrl: null, seed: "#2" },
        score1: 0,
        score2: 0,
        winner: null,
        status: "ready",
        nextMatchId: null,
        nextSlot: null,
      },
    ],
  };
}

/**
 * Parses compact `m=` match expressions like:
 * - "Ali Raza vs Hamza Tariq"
 * - "Quarter-Final|Ali Raza|Hamza Tariq"
 * - "Quarter-Final|Ali Raza|Hamza Tariq|tekken-7|3"
 */
function parseCompactMatch(
  raw: string,
  idx: number,
  defaultGameSlug: string,
  defaultBestOf: number,
  games: VsGameOption[]
): TournamentMatch | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let round = `Match ${idx + 1}`;
  let p1Name = "";
  let p2Name = "";
  let gameSlug = defaultGameSlug;
  let bestOf = defaultBestOf;

  if (trimmed.includes("|")) {
    const parts = trimmed.split("|").map((s) => s.trim());
    if (parts.length === 2) {
      [p1Name, p2Name] = parts;
    } else if (parts.length >= 3) {
      [round, p1Name, p2Name] = parts;
      if (parts[3]) gameSlug = resolveGameOption(games, parts[3]).slug;
      if (parts[4]) bestOf = clampBestOf(parts[4], defaultBestOf);
    }
  } else {
    const vsSplit = trimmed.split(/\s+vs\.?\s+/i);
    if (vsSplit.length >= 2) {
      p1Name = vsSplit[0].trim();
      p2Name = vsSplit.slice(1).join(" vs ").trim();
    } else {
      return null;
    }
  }

  if (!p1Name && !p2Name) return null;

  const m: TournamentMatch = {
    id: `m${idx + 1}`,
    roundIndex: 0,
    slotIndex: idx,
    round: round || `Match ${idx + 1}`,
    gameSlug,
    bestOf,
    p1: { name: p1Name || "Player 1", photoUrl: null },
    p2: { name: p2Name || "Player 2", photoUrl: null },
    score1: 0,
    score2: 0,
    winner: null,
    status: "ready",
    nextMatchId: null,
    nextSlot: null,
  };
  m.status = computeStatus(m);
  return m;
}

function tryDecodeJsonParam(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    // Also support URL-safe base64 JSON payloads generated by scripts/AI
    try {
      const normalized = trimmed.replace(/-/g, "+").replace(/_/g, "/");
      const decoded =
        typeof Buffer !== "undefined"
          ? Buffer.from(normalized, "base64").toString("utf8")
          : atob(normalized);
      return JSON.parse(decoded) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

export interface ParsedTournamentRequest {
  tournament: TournamentState;
  requestedMatchId: string | null;
  view: "stage" | "bracket";
  cleanStage: boolean;
  fromQuery: boolean;
}

/**
 * Shared parser used by BOTH `GET /api/gamathon/vs` and `/gamathon/vs`.
 * Supports:
 *  1) Single match: `?game=tekken-7&p1=Ali&p2=Hamza&round=Grand+Final&bo=3&s1=1&s2=0`
 *  2) Auto-bracketed knockout: `?game=tekken-7&title=Tekken+Cup&players=A,B,C,D,E,F,G,H&bo=3`
 *  3) Custom match slate: `?game=fifa&m=QF1|Ali|Hamza&m=QF2|Usman|Bilal`
 *  4) JSON payload: `?data={"title":"...","game":"...","players":[...]|"matches":[...]}`
 *  5) Direct match jump: `&match=r1m2` or `&match=2`
 */
export function parseTournamentFromParams(
  params: URLSearchParams,
  games: VsGameOption[]
): ParsedTournamentRequest {
  const cleanStage =
    params.get("clean") === "1" || params.get("stage") === "1";
  const requestedMatchId = params.get("match")?.trim() || null;
  const requestedView = params.get("view")?.trim().toLowerCase();

  // 1. JSON payload (`?data=...`)
  const dataRaw = params.get("data");
  if (dataRaw) {
    const obj = tryDecodeJsonParam(dataRaw);
    if (obj) {
      const game = resolveGameOption(
        games,
        typeof obj.game === "string" ? obj.game : params.get("game")
      );
      const bestOf = clampBestOf(obj.bestOf ?? obj.bo ?? params.get("bo"), 3);
      const title =
        typeof obj.title === "string" && obj.title.trim()
          ? obj.title.trim()
          : `${game.name} Tournament`;

      if (Array.isArray(obj.players) && obj.players.length >= 2) {
        const players = obj.players
          .map((p) => (typeof p === "string" ? p.trim() : ""))
          .filter(Boolean);
        const tournament = buildKnockoutBracket({
          title,
          gameSlug: game.slug,
          bestOf,
          players,
        });
        const view =
          requestedView === "stage" || Boolean(requestedMatchId)
            ? "stage"
            : tournament.matches.length > 1
              ? "bracket"
              : "stage";
        return {
          tournament,
          requestedMatchId,
          view,
          cleanStage,
          fromQuery: true,
        };
      }

      if (Array.isArray(obj.matches) && obj.matches.length > 0) {
        const parsedMatches: TournamentMatch[] = [];
        obj.matches.forEach((rawM, idx) => {
          if (!rawM || typeof rawM !== "object") return;
          const r = rawM as Record<string, unknown>;
          const mGame = resolveGameOption(
            games,
            typeof r.game === "string"
              ? r.game
              : typeof r.gameSlug === "string"
                ? r.gameSlug
                : game.slug
          );
          const p1Raw =
            typeof r.p1 === "string"
              ? r.p1
              : (r.p1 as Record<string, unknown> | undefined)?.name;
          const p2Raw =
            typeof r.p2 === "string"
              ? r.p2
              : (r.p2 as Record<string, unknown> | undefined)?.name;
          const match: TournamentMatch = {
            id: typeof r.id === "string" && r.id.trim() ? r.id.trim() : `m${idx + 1}`,
            roundIndex: typeof r.roundIndex === "number" ? r.roundIndex : 0,
            slotIndex: typeof r.slotIndex === "number" ? r.slotIndex : idx,
            round:
              typeof r.round === "string" && r.round.trim()
                ? r.round.trim()
                : `Match ${idx + 1}`,
            gameSlug: mGame.slug,
            bestOf: clampBestOf(r.bestOf ?? r.bo, bestOf),
            p1: {
              name: typeof p1Raw === "string" ? p1Raw.trim() : "Player 1",
              photoUrl: null,
              seed: typeof r.seed1 === "string" ? r.seed1 : undefined,
            },
            p2: {
              name: typeof p2Raw === "string" ? p2Raw.trim() : "Player 2",
              photoUrl: null,
              seed: typeof r.seed2 === "string" ? r.seed2 : undefined,
            },
            score1: clampScore(r.score1 ?? r.s1),
            score2: clampScore(r.score2 ?? r.s2),
            winner: r.winner === "p1" || r.winner === "p2" ? r.winner : null,
            status: "ready",
            nextMatchId:
              typeof r.nextMatchId === "string" ? r.nextMatchId : null,
            nextSlot:
              r.nextSlot === "p1" || r.nextSlot === "p2" ? r.nextSlot : null,
          };
          match.status = computeStatus(match);
          parsedMatches.push(match);
        });

        if (parsedMatches.length > 0) {
          const isBracket = parsedMatches.some((m) => Boolean(m.nextMatchId));
          const tournament: TournamentState = {
            id: `t-json-${Date.now().toString(36)}`,
            title,
            gameSlug: game.slug,
            bestOf,
            mode:
              parsedMatches.length === 1
                ? "single"
                : isBracket
                  ? "bracket"
                  : "list",
            matches: parsedMatches,
            champion: null,
          };
          const view =
            requestedView === "stage" ||
            Boolean(requestedMatchId) ||
            parsedMatches.length === 1
              ? "stage"
              : "bracket";
          return {
            tournament,
            requestedMatchId,
            view,
            cleanStage,
            fromQuery: true,
          };
        }
      }
    }
  }

  const defaultGame = resolveGameOption(games, params.get("game"));
  const bestOf = clampBestOf(params.get("bo") ?? params.get("bestOf"), 3);
  const title =
    params.get("title")?.trim() ||
    params.get("tournament")?.trim() ||
    `${defaultGame.name} Championship`;

  // 2. Auto-bracketed knockout via `?players=A,B,C,D...`
  const playersParam = params.get("players")?.trim();
  if (playersParam) {
    const players = playersParam
      .split(/[,\n|]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (players.length >= 2) {
      const tournament = buildKnockoutBracket({
        title,
        gameSlug: defaultGame.slug,
        bestOf,
        players,
      });
      const view =
        requestedView === "stage" ||
        Boolean(requestedMatchId) ||
        tournament.matches.length === 1
          ? "stage"
          : "bracket";
      return {
        tournament,
        requestedMatchId,
        view,
        cleanStage,
        fromQuery: true,
      };
    }
  }

  // 3. Repeatable compact match list via `?m=...&m=...`
  const matchParams = params.getAll("m").filter((s) => s.trim().length > 0);
  if (matchParams.length > 0) {
    const matches = matchParams
      .map((raw, i) =>
        parseCompactMatch(raw, i, defaultGame.slug, bestOf, games)
      )
      .filter((m): m is TournamentMatch => m !== null);

    if (matches.length > 0) {
      const tournament: TournamentState = {
        id: `t-list-${Date.now().toString(36)}`,
        title,
        gameSlug: defaultGame.slug,
        bestOf,
        mode: matches.length === 1 ? "single" : "list",
        matches,
        champion: null,
      };
      const view =
        requestedView === "stage" ||
        Boolean(requestedMatchId) ||
        matches.length === 1
          ? "stage"
          : "bracket";
      return {
        tournament,
        requestedMatchId,
        view,
        cleanStage,
        fromQuery: true,
      };
    }
  }

  // 4. Direct single match (`?game=...&p1=...&p2=...&round=...`)
  const hasSingle =
    params.has("p1") ||
    params.has("p2") ||
    params.has("game") ||
    params.has("round") ||
    params.has("bo");

  if (hasSingle) {
    const m: TournamentMatch = {
      id: "m1",
      roundIndex: 0,
      slotIndex: 0,
      round: params.get("round")?.trim() ?? "Grand Final",
      gameSlug: defaultGame.slug,
      bestOf,
      p1: {
        name: params.get("p1")?.trim() || "Player 1",
        photoUrl: null,
        seed: params.get("seed1")?.trim() || undefined,
      },
      p2: {
        name: params.get("p2")?.trim() || "Player 2",
        photoUrl: null,
        seed: params.get("seed2")?.trim() || undefined,
      },
      score1: clampScore(params.get("s1")),
      score2: clampScore(params.get("s2")),
      winner: null,
      status: "ready",
      nextMatchId: null,
      nextSlot: null,
    };
    return {
      tournament: {
        id: "t-single",
        title,
        gameSlug: defaultGame.slug,
        bestOf,
        mode: "single",
        matches: [m],
        champion: null,
      },
      requestedMatchId: "m1",
      view: requestedView === "bracket" ? "bracket" : "stage",
      cleanStage,
      fromQuery: true,
    };
  }

  // 5. Fallback default
  return {
    tournament: createDefaultTournament(games),
    requestedMatchId: "m1",
    view: requestedView === "bracket" ? "bracket" : "stage",
    cleanStage,
    fromQuery: false,
  };
}

export function resolveMatchByIdOrIndex(
  matches: TournamentMatch[],
  requested: string | null
): TournamentMatch {
  if (requested) {
    const byId = matches.find(
      (m) => m.id.toLowerCase() === requested.toLowerCase()
    );
    if (byId) return byId;
    const num = Number(requested);
    if (Number.isInteger(num) && num >= 1 && num <= matches.length) {
      return matches[num - 1];
    }
  }
  return (
    matches.find((m) => m.status === "ready") ??
    matches.find((m) => m.status !== "completed") ??
    matches[0]
  );
}

export function buildMatchShareQuery(
  match: TournamentMatch,
  cleanStage: boolean
): string {
  const qs = new URLSearchParams();
  qs.set("game", match.gameSlug);
  if (match.round) qs.set("round", match.round);
  if (match.bestOf !== 3) qs.set("bo", String(match.bestOf));
  if (match.p1.name) qs.set("p1", match.p1.name);
  if (match.p2.name) qs.set("p2", match.p2.name);
  if (match.score1 > 0) qs.set("s1", String(match.score1));
  if (match.score2 > 0) qs.set("s2", String(match.score2));
  if (cleanStage) qs.set("clean", "1");
  return qs.toString();
}

export function buildTournamentShareQuery(
  tournament: TournamentState,
  opts?: { matchId?: string; cleanStage?: boolean }
): string {
  if (tournament.matches.length === 1) {
    return buildMatchShareQuery(
      tournament.matches[0],
      Boolean(opts?.cleanStage)
    );
  }

  const qs = new URLSearchParams();
  qs.set("title", tournament.title);
  qs.set("game", tournament.gameSlug);
  qs.set("bo", String(tournament.bestOf));

  if (tournament.mode === "bracket") {
    const roundOnePlayers: string[] = [];
    tournament.matches
      .filter((m) => m.roundIndex === 0)
      .sort((a, b) => a.slotIndex - b.slotIndex)
      .forEach((m) => {
        roundOnePlayers.push(m.p1.name, m.p2.name);
      });
    qs.set("players", roundOnePlayers.join(","));
  } else {
    tournament.matches.forEach((m) => {
      qs.append("m", `${m.round}|${m.p1.name}|${m.p2.name}|${m.gameSlug}`);
    });
  }

  if (opts?.matchId) qs.set("match", opts.matchId);
  if (opts?.cleanStage) qs.set("clean", "1");
  return qs.toString();
}
