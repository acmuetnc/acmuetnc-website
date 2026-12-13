"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { FileText, Search } from "lucide-react";
import { getEventRegistrationHref, type ChapterEvent, type GamathonEventInfo } from "@/data/events";
import { formatPkr } from "@/lib/utils";
import { CopyLinkButton } from "@/components/copy-link-button";
import { OchiButton } from "@/components/ochi/rounded-button";
import { GamathonTitle } from "../gamathon-title";

const MODES = [
  { id: "all", label: "All games" },
  { id: "solo", label: "Solo" },
  { id: "team", label: "Duo & squad" },
] as const;

type Mode = (typeof MODES)[number]["id"];

function feeLabel(game: ChapterEvent): string {
  if (game.feeIsTbd) return "Fee TBD";
  return game.feePkr === 0 ? "Free entry" : formatPkr(game.feePkr);
}

function GameActions({ game }: { game: ChapterEvent }) {
  const href = getEventRegistrationHref(game);
  const pdf = game.ruleBook?.pdfHref;
  const external = pdf?.startsWith("http");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {game.feeIsTbd ? (
        <span className="inline-flex h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white/55">
          Opens soon
        </span>
      ) : (
        <OchiButton href={href} title="Register" variant="arena" ariaLabel={`Register for ${game.name}`} />
      )}
      <span className="ml-auto flex items-center gap-2">
        {pdf && (
          <a
            href={pdf}
            download={game.ruleBook?.pdfFilename}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            aria-label={`Download ${game.name} rule book`}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/25 px-3.5 text-xs font-bold transition-colors hover:border-[#ffc2a9] hover:text-[#ffc2a9]"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Rules
          </a>
        )}
        <CopyLinkButton path={href} label={`Copy ${game.name} link`} variant="arena" iconOnly />
      </span>
    </div>
  );
}

function FeaturedGame({ game }: { game: ChapterEvent }) {
  return (
    <article className="group grid overflow-hidden rounded-[20px] bg-[#2b1d7a] lg:grid-cols-[1.25fr_1fr]">
      <div className="relative min-h-64 overflow-hidden sm:min-h-80 lg:min-h-[420px]">
        <Image
          src={game.image}
          alt={game.name}
          fill
          sizes="(max-width: 1024px) 100vw, 55vw"
          className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] group-hover:scale-105"
        />
      </div>
      <div className="flex flex-col justify-between gap-8 p-6 sm:p-10">
        <div>
          <div className={`flex items-center justify-between gap-4 ${game.sponsorLogo ? "mb-3 border-b border-white/20 pb-5" : ""}`}>
            <p className="text-sm font-bold text-[#ffc2a9]">Sponsored tournament · {feeLabel(game)}</p>
            {game.sponsorLogo && (
              <Image src={game.sponsorLogo} alt={`${game.name} sponsor logo`} width={240} height={220} className="h-20 w-auto shrink-0 object-contain" />
            )}
          </div>
          <h3 className="gamathon-climate mt-3 text-4xl uppercase leading-[1.1] sm:text-6xl">{game.name}</h3>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80 sm:text-base">{game.subtitle}</p>
        </div>
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 border-y border-white/20">
            <div className="py-4 pr-4">
              <dt className="text-xs text-white/65">Cash prize</dt>
              <dd className="gamathon-climate mt-1 text-xl uppercase text-[#ffc2a9] sm:text-2xl">{game.prizePoolOrPerks || "TBA"}</dd>
            </div>
            <div className="border-l border-white/20 py-4 pl-5">
              <dt className="text-xs text-white/65">{game.eligibilityLabel}</dt>
              <dd className="mt-1.5 text-base font-bold sm:text-lg">{game.formatLabel}</dd>
            </div>
          </dl>
          <GameActions game={game} />
        </div>
      </div>
    </article>
  );
}

function GameCard({ game }: { game: ChapterEvent }) {
  return (
    <article className={`group flex flex-col ${game.feeIsTbd ? "opacity-65" : ""}`}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[15px] bg-[#2b1d7a]">
        <Image
          src={game.image}
          alt={game.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
          className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] group-hover:scale-110"
        />
        <span className="absolute right-3 top-3 rounded-full bg-[#160f45] px-3 py-1 text-xs font-bold tabular-data">
          {feeLabel(game)}
        </span>
      </div>

      <h3 className="gamathon-climate mt-5 text-2xl uppercase leading-tight">
        {game.feeIsTbd ? (
          game.name
        ) : (
          <Link href={getEventRegistrationHref(game)} className="transition-colors hover:text-[#ffc2a9]">
            {game.name}
          </Link>
        )}
      </h3>
      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-white/70">{game.subtitle}</p>

      <dl className="mb-4 mt-4 flex items-end justify-between gap-3 border-y border-white/20 py-3">
        <div>
          <dt className="text-xs text-white/60">Cash prize</dt>
          <dd className="mt-0.5 text-lg font-extrabold text-[#ffc2a9] tabular-data">{game.prizePoolOrPerks || "TBA"}</dd>
        </div>
        <div className="text-right">
          <dt className="sr-only">Format</dt>
          <dd className="text-sm font-semibold">{game.formatLabel}</dd>
          {!game.interUniversity && <dd className="text-xs text-white/60">UET NC only</dd>}
        </div>
      </dl>
      <div className="mt-auto">
        <GameActions game={game} />
      </div>
    </article>
  );
}

export function GamathonLineup({
  eventInfo,
  tournaments,
}: {
  eventInfo: GamathonEventInfo;
  tournaments: ChapterEvent[];
}) {
  const urlQuery = useSearchParams().get("q") ?? "";
  const [filter, setFilter] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("all");
  const value = filter ?? urlQuery;
  const query = value.trim().toLowerCase();

  const visible = tournaments.filter(
    (t) =>
      (mode === "all" || (mode === "solo" ? (t.maxTeamSize ?? 1) === 1 : (t.maxTeamSize ?? 1) > 1)) &&
      (!query || [t.name, t.subtitle, t.formatLabel].some((s) => s.toLowerCase().includes(query)))
  );
  const featured = visible.filter((t) => t.sponsored);
  const rest = visible.filter((t) => !t.sponsored);

  return (
    <section
      id="brackets"
      aria-labelledby="brackets-heading"
      className="ochi-px ochi-py relative z-10 scroll-mt-20 rounded-t-[20px] bg-[#160f45]"
    >
      <div className="border-b border-white/20 pb-8">
        <div>
          <GamathonTitle
            as="h2"
            id="brackets-heading"
            text="Pick your game"
            className="gamathon-climate pb-2 text-[9vw] uppercase leading-[1.15] sm:text-6xl lg:text-7xl"
          />
          {eventInfo.registrationDeadlineLabel && (
            <p className="mt-3 text-sm text-white/80 sm:text-base">
              Registration closes <strong className="text-[#ffc2a9]">{eventInfo.registrationDeadlineLabel}</strong>
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by team size">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`h-10 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors ${
                  mode === m.id ? "border-white bg-white text-[#24196b]" : "border-white/25 hover:border-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <label className="flex h-10 items-center gap-2 rounded-full border border-white/25 px-4 focus-within:border-[#ffc2a9] sm:w-56">
            <Search className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
            <input
              type="search"
              value={value}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search games"
              aria-label="Search games"
              className="w-full bg-transparent text-sm placeholder:text-white/50 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {featured.length > 0 && (
        <div className="mt-10 grid gap-6">
          {featured.map((game) => (
            <FeaturedGame key={game.id} game={game} />
          ))}
        </div>
      )}

      <div className="mt-12 grid grid-cols-1 gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rest.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>

      {visible.length === 0 && (
        <p className="py-12 text-center text-white/75">
          {tournaments.length === 0 ? "Games will be announced soon." : "No game matches that. Try another name or choose All games."}
        </p>
      )}
    </section>
  );
}
