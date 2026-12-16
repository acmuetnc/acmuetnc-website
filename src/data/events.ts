export type RegistrationMode = "solo" | "duo" | "squad";
export type EventCategory =
  | "gamathon"
  | "hackathon"
  | "octoberfest"
  | "workshops"
  | (string & {});

export interface PaymentTreasuryConfig {
  /** Official payment QR image path or URL */
  qrImagePath: string;
  providerName: string;
  accountTitle: string;
  accountNumber: string;
}

export interface RegistrationTrackOption {
  id: string;
  label: string;
  feePkr: number;
  note?: string;
}

export interface EventRuleBook {
  pdfHref: string;
  pdfFilename: string;
}

export interface ChapterEvent {
  id: string;
  slug: string;
  category: EventCategory;
  name: string;
  shortName: string;
  subtitle: string;
  dateLabel: string;
  venue: string;
  formatLabel: string;
  teamMode: RegistrationMode;
  minTeamSize: number;
  maxTeamSize: number;
  feePkr: number;
  feeNote: string;
  feeIsConfigurablePlaceholder: boolean;
  feeIsTbd?: boolean;
  sponsored?: boolean;
  /** Sponsor logo URL, shown on the public site when `sponsored` is true. */
  sponsorLogo?: string;
  interUniversity: boolean;
  eligibilityLabel: string;
  prizePoolOrPerks: string;
  spotsLabel: string;
  accentHex: string;
  image: string;
  highlights: string[];
  rules: string[];
  ruleBook?: EventRuleBook;
  tracks?: RegistrationTrackOption[];
  whatsappGroupUrl?: string;
  requiresGameTag?: boolean;
  /** When true (with requiresGameTag), the game tag field is shown but players may leave it blank. */
  gameTagOptional?: boolean;
  gameTagLabel?: string;
  gameTagPlaceholder?: string;
  /** When true (with requiresGameTag), captain & teammate tags are restricted to numeric UIDs (8–12 digits). */
  gameTagNumericOnly?: boolean;
}

export interface GamathonEventInfo {
  targetIso: string;
  dateLabel: string;
  shortDateLabel: string;
  registrationDeadlineIso?: string;
  registrationDeadlineLabel: string;
  shortDeadlineLabel: string;
  venue: string;
  shortVenue: string;
  whatsappGroupUrl: string;
  stallsAllowed: boolean;
  stallsContactPhone: string;
  stallsHeadline: string;
  stallsDescription: string;
}

export function slugifyGameSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function getEventRegistrationHref(event: ChapterEvent): string {
  return event.category === "gamathon"
    ? `/gamathon/${event.slug}`
    : `/events/${event.slug}`;
}
