import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { getEventRegistrationHref } from "@/data/events";
import { formatPkr } from "@/lib/utils";
import { GamathonRegistrationForm } from "@/components/gamathon/gamathon-registration-form";
import { GamathonTitle } from "@/components/gamathon/gamathon-title";
import { CopyLinkButton } from "@/components/copy-link-button";
import { OchiButton } from "@/components/ochi/rounded-button";
import { GamathonCountdown } from "@/components/gamathon/gamathon-countdown";
import { GAMATHON_ORIGIN } from "@/lib/domains";
import { getGamathonConfig } from "@/lib/gamathon-config";
import {
  buildBreadcrumbJsonLd,
  buildTournamentEventJsonLd,
  serializeJsonLd,
} from "@/lib/seo";

const PLACEHOLDER_SLUG = "__placeholder__";

export async function generateStaticParams() {
  const { tournaments } = await getGamathonConfig();
  if (tournaments.length === 0) {
    return [{ slug: PLACEHOLDER_SLUG }];
  }
  return tournaments.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/gamathon/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (slug === PLACEHOLDER_SLUG) {
    return { title: "Tournament Not Found | ACM UET NC" };
  }
  const { tournaments } = await getGamathonConfig();
  const game = tournaments.find((item) => item.slug === slug);
  if (!game) {
    return { title: "Tournament Not Found | ACM UET NC" };
  }
  const canonical = `${GAMATHON_ORIGIN}/${game.slug}`;
  const title = `${game.name} Registration | Gamathon 4.0 — ACM UET NC`;
  const description = `${game.subtitle}. ${game.formatLabel}. ${game.feeNote} Official Gamathon 4.0 tournament registration at UET New Campus.`;
  const imageUrl = game.image.startsWith("http")
    ? game.image
    : `${GAMATHON_ORIGIN}${game.image}`;
  return {
    title,
    description,
    keywords: [
      game.name,
      game.shortName,
      `${game.shortName} tournament UET`,
      `${game.shortName} Gamathon 4.0`,
      "Gamathon 4.0",
      "ACM UET New Campus",
    ],
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      url: canonical,
      images: [{ url: imageUrl, alt: `${game.name} — Gamathon 4.0` }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default async function GamathonBracketPage({
  params,
}: PageProps<"/gamathon/[slug]">) {
  const { slug } = await params;
  if (slug === PLACEHOLDER_SLUG) notFound();
  const config = await getGamathonConfig();
  const { eventInfo, tournaments } = config;
  const game = tournaments.find((item) => item.slug === slug);
  if (!game) notFound();

  const currentHref = getEventRegistrationHref(game);
  const isTbd = Boolean(game.feeIsTbd);
  const isFree = !isTbd && game.feePkr === 0;

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Gamathon 4.0", url: `${GAMATHON_ORIGIN}/` },
    { name: game.name, url: `${GAMATHON_ORIGIN}/${game.slug}` },
  ]);

  const pdf = game.ruleBook?.pdfHref;
  const specs = [
    { label: "Cash prize", value: game.prizePoolOrPerks },
    { label: "Entry", value: isTbd ? "TBD" : isFree ? "Free" : formatPkr(game.feePkr) },
    { label: "Players", value: game.formatLabel.split(" · ")[0] },
    { label: "Schedule", value: game.dateLabel.replace("Gamathon 4.0 · ", "") },
    { label: "Venue", value: eventInfo.shortVenue || game.venue.split(" · ")[0] },
  ].filter((spec) => spec.value);

  return (
    <main className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(buildTournamentEventJsonLd(game, eventInfo)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(breadcrumbJsonLd),
        }}
      />

      <div className="ochi-px flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-white/20 py-3">
        <Link
          href="/gamathon#brackets"
          className="inline-flex items-center gap-2 text-sm font-semibold transition-colors hover:text-[#ffc2a9]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All games
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <GamathonCountdown variant="compact" eventInfo={eventInfo} />
          <CopyLinkButton path={currentHref} label="Copy form link" variant="arena" />
        </div>
      </div>

      <nav
        aria-label="Gamathon tournament registration links"
        className="ochi-px flex items-center gap-2 overflow-x-auto py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tournaments.map((item) => {
          const active = item.slug === game.slug;
          return (
            <Link
              key={item.id}
              href={getEventRegistrationHref(item)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${
                active ? "border-white bg-white text-[#24196b]" : "border-white/25 hover:border-white"
              }`}
            >
              {item.shortName}
            </Link>
          );
        })}
      </nav>

      <section className="ochi-px grid items-center gap-8 pb-14 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="relative lg:order-last">
          <div className="relative aspect-[16/10] overflow-hidden rounded-[20px] bg-[#2b1d7a] lg:aspect-[4/3]">
            <Image
              src={game.image}
              alt={game.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
          {isFree && (
            <div aria-hidden="true" className="absolute -right-3 -top-6 flex h-28 w-28 items-center justify-center sm:-right-6 sm:h-36 sm:w-36">
              <Image src="/gamathon/sticker-burst.png" alt="" fill sizes="144px" className="object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.4)]" />
              <span className="gamathon-script relative -rotate-6 text-center text-lg leading-tight text-[#24196b] sm:text-2xl">
                Free
                <br />
                Entry
              </span>
            </div>
          )}
        </div>

        <div className="@container">
          <div className="flex items-center justify-between gap-4 sm:gap-6">
            <GamathonTitle
              as="h1"
              text={game.name}
              className="gamathon-climate min-w-0 flex-1 pb-2 text-[10.5cqw] uppercase leading-[1.15]"
            />
            {game.sponsored && game.sponsorLogo && (
              <p className="flex shrink-0 flex-col items-center gap-2 border-l border-white/20 pl-4 text-xs font-semibold text-white/75 sm:pl-6">
                <span>Sponsored by</span>
                <Image src={game.sponsorLogo} alt={`${game.name} sponsor logo`} width={240} height={220} className="h-16 w-auto object-contain sm:h-24" />
              </p>
            )}
          </div>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-lg">{game.subtitle}</p>

          <dl className="mt-7 grid grid-cols-2 border-t border-white/20 sm:grid-cols-3">
            {specs.map((spec) => (
              <div key={spec.label} className="border-b border-white/20 py-4 pr-4">
                <dt className="text-xs text-white/65">{spec.label}</dt>
                <dd className={`mt-1 font-extrabold ${spec.label === "Cash prize" ? "text-xl text-[#ffc2a9]" : "text-sm sm:text-base"}`}>
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!isTbd && <OchiButton href="#register" title="Register" variant="arena" />}
            {pdf && (
              <>
                <OchiButton
                  href={pdf}
                  download={game.ruleBook?.pdfFilename}
                  external={pdf.startsWith("http")}
                  title="Download rules"
                  variant="arena-outline"
                  icon={<Download size={16} aria-hidden="true" />}
                />
                <a href={pdf} target="_blank" rel="noopener noreferrer" className="link-flash text-sm font-semibold">
                  Open PDF
                </a>
              </>
            )}
          </div>
        </div>
      </section>

      <section id="register" className="ochi-px ochi-py scroll-mt-20 rounded-t-[20px] bg-[#160f45]">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 border-b border-white/20 pb-8">
            <GamathonTitle
              as="h2"
              text="Lock your slot"
              className="gamathon-climate pb-2 text-[9vw] uppercase leading-[1.15] sm:text-6xl lg:text-7xl"
            />
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 sm:text-base">
              Fill the form like a quick chat. Your {game.shortName} pass is issued as soon as you submit.
              {eventInfo.registrationDeadlineLabel && (
                <> Registration closes <strong className="text-[#ffc2a9]">{eventInfo.registrationDeadlineLabel}</strong>.</>
              )}
            </p>
          </div>

          <GamathonRegistrationForm
            key={game.id}
            event={game}
            eventInfo={eventInfo}
            payment={config.payment}
            showPassPreview
          />
        </div>
      </section>
    </main>
  );
}
