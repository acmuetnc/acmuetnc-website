import {
  slugifyGameSlug,
  type ChapterEvent,
  type EventRuleBook,
  type GamathonEventInfo,
  type PaymentTreasuryConfig,
  type RegistrationMode,
} from "@/data/events";

export { slugifyGameSlug };

export type CouponDiscountType = "percent" | "flat";

export interface GamathonCoupon {
  id: string;
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  applicableEventIds: string[];
  maxUses: number | null;
  description: string;
  active: boolean;
  createdAt: string;
}

export interface GamathonConfig {
  eventInfo: GamathonEventInfo;
  payment: PaymentTreasuryConfig;
  tournaments: ChapterEvent[];
  coupons: GamathonCoupon[];
}

export function emptyGamathonEventInfo(): GamathonEventInfo {
  return {
    targetIso: "",
    dateLabel: "",
    shortDateLabel: "",
    registrationDeadlineIso: "",
    registrationDeadlineLabel: "",
    shortDeadlineLabel: "",
    venue: "",
    shortVenue: "",
    whatsappGroupUrl: "",
    stallsAllowed: false,
    stallsContactPhone: "",
    stallsHeadline: "",
    stallsDescription: "",
  };
}

export function emptyPaymentConfig(): PaymentTreasuryConfig {
  return {
    qrImagePath: "",
    providerName: "",
    accountTitle: "",
    accountNumber: "",
  };
}

const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const GAME_ACCENT_PALETTE = [
  "#FF2E88",
  "#8B3DFF",
  "#1452D6",
  "#E11D48",
  "#0EA5E9",
  "#D97706",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
] as const;

export function pickGameAccent(index: number): string {
  return GAME_ACCENT_PALETTE[Math.abs(index) % GAME_ACCENT_PALETTE.length];
}

function formatTime12h(hour: number, minute: number): string {
  const ampm = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 || 12;
  return `${h12}:${String(minute).padStart(2, "0")} ${ampm}`;
}

/**
 * Formats an ISO wall-clock timestamp like "2026-12-22T09:00:00+05:00" into
 * all display labels without local-timezone drift.
 */
export function deriveEventDateLabels(targetIso: string): {
  dateLabel: string;
  shortDateLabel: string;
  gameDateLabel: string;
} | null {
  const m = targetIso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }
  const monthFull = MONTHS_FULL[month - 1];
  const monthShort = MONTHS_SHORT[month - 1].toUpperCase();
  const time = formatTime12h(hour, minute);
  return {
    dateLabel: `${day} ${monthFull} ${year} · ${time}`,
    shortDateLabel: `${day} ${monthShort} · ${time}`,
    gameDateLabel: `${day} ${monthFull} · ${time}`,
  };
}

/** Parses legacy labels like "19 December 2026" or "19 Dec 2026" into "YYYY-MM-DD". */
export function parseDeadlineLabelToIso(label: string): string | null {
  const isoMatch = label.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  const textMatch = label.trim().match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (!textMatch) return null;
  const day = Number(textMatch[1]);
  const rawMonth = textMatch[2].toLowerCase();
  const year = Number(textMatch[3]);
  const monthIdx = MONTHS_FULL.findIndex(
    (name, i) =>
      name.toLowerCase() === rawMonth ||
      MONTHS_SHORT[i].toLowerCase() === rawMonth
  );
  if (monthIdx === -1 || day < 1 || day > 31) return null;
  return `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function deriveDeadlineLabels(deadlineIso: string): {
  registrationDeadlineIso: string;
  registrationDeadlineLabel: string;
  shortDeadlineLabel: string;
} | null {
  const m = deadlineIso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const monthFull = MONTHS_FULL[month - 1];
  const monthShort = MONTHS_SHORT[month - 1];
  return {
    registrationDeadlineIso: `${m[1]}-${m[2]}-${m[3]}`,
    registrationDeadlineLabel: `${day} ${monthFull} ${year}`,
    shortDeadlineLabel: `Last Date: ${day} ${monthShort}`,
  };
}

export function deriveShortVenue(venue: string): string {
  const clean = venue.trim();
  if (!clean) return "";
  return clean
    .replace(/Department of /gi, "Dept. of ")
    .replace(/Computer Science/gi, "CS")
    .replace(/UET New Campus(\s*\(KSK\))?/gi, "UET NC");
}

export function deriveTeamMode(min: number, max: number): RegistrationMode {
  if (max <= 1) return "solo";
  if (min === 2 && max === 2) return "duo";
  return "squad";
}

export function deriveFormatLabel(min: number, max: number): string {
  const lo = Math.max(1, Math.round(min));
  const hi = Math.max(lo, Math.round(max));
  if (hi === 1) return "Solo (1 Player)";
  if (lo === 2 && hi === 2) return "Duo (2 Players)";
  if (lo === hi) return `${hi}-Player Squad`;
  if (lo === 1) return `Team of up to ${hi}`;
  return `${lo}–${hi} Player Squad`;
}

export function deriveEligibilityLabel(interUniversity: boolean): string {
  return interUniversity
    ? "UET NC & Visiting Students"
    : "UET NC Active Students";
}

export function deriveFeeNote(opts: {
  feeIsTbd?: boolean;
  feePkr: number;
  interUniversity: boolean;
  teamMode: RegistrationMode;
  providerName?: string;
}): string {
  if (opts.feeIsTbd) return "Registration opens soon — fee TBD";
  if (opts.feePkr === 0) {
    return opts.interUniversity
      ? "Free — No payment required"
      : "Free — Active UET New Campus (KSK) Students (No payment required)";
  }
  const unit =
    opts.teamMode === "solo"
      ? "player"
      : opts.teamMode === "duo"
        ? "duo"
        : "team";
  const provider = opts.providerName?.trim() || "Payment";
  return `PKR ${opts.feePkr.toLocaleString("en-PK")} / ${unit} · ${provider} QR + screenshot proof`;
}

export function getDefaultGamathonConfig(): GamathonConfig {
  return {
    eventInfo: emptyGamathonEventInfo(),
    payment: emptyPaymentConfig(),
    tournaments: [],
    coupons: [],
  };
}

export function normalizeCouponCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
}

function sanitizeCoupon(raw: unknown, index: number): GamathonCoupon | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const code = normalizeCouponCode(asString(obj.code));
  if (!code || code.length < 2) return null;

  const discountType: CouponDiscountType =
    obj.discountType === "percent" ? "percent" : "flat";
  const rawVal = asInt(obj.discountValue, 0, 1);
  const discountValue =
    discountType === "percent" ? Math.min(100, Math.max(1, rawVal)) : Math.max(1, rawVal);

  const rawMax = obj.maxUses;
  let maxUses: number | null = null;
  if (rawMax !== null && rawMax !== undefined && rawMax !== "") {
    const parsedMax = Number(rawMax);
    if (Number.isFinite(parsedMax) && parsedMax >= 1) {
      maxUses = Math.round(parsedMax);
    }
  }

  return {
    id: asString(obj.id) || `coupon-${code.toLowerCase()}-${index + 1}`,
    code,
    discountType,
    discountValue,
    applicableEventIds: asStringArray(obj.applicableEventIds),
    maxUses,
    description: asString(obj.description).slice(0, 140),
    active: asBoolean(obj.active, true),
    createdAt: asString(obj.createdAt) || new Date().toISOString(),
  };
}

export interface CouponEvaluation {
  valid: boolean;
  coupon: GamathonCoupon | null;
  baseFeePkr: number;
  discountPkr: number;
  finalFeePkr: number;
  error: string | null;
}

export function evaluateGamathonCoupon(opts: {
  coupons: GamathonCoupon[];
  rawCode: string;
  eventId: string;
  baseFeePkr: number;
  usedCount?: number;
}): CouponEvaluation {
  const baseFeePkr = Math.max(0, Math.round(opts.baseFeePkr));
  const code = normalizeCouponCode(opts.rawCode);
  if (!code) {
    return {
      valid: false,
      coupon: null,
      baseFeePkr,
      discountPkr: 0,
      finalFeePkr: baseFeePkr,
      error: "Enter a coupon code.",
    };
  }

  const coupon =
    opts.coupons.find((c) => normalizeCouponCode(c.code) === code) ?? null;
  if (!coupon) {
    return {
      valid: false,
      coupon: null,
      baseFeePkr,
      discountPkr: 0,
      finalFeePkr: baseFeePkr,
      error: `Coupon "${code}" was not found.`,
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      coupon,
      baseFeePkr,
      discountPkr: 0,
      finalFeePkr: baseFeePkr,
      error: `Coupon "${coupon.code}" is currently disabled.`,
    };
  }

  if (
    coupon.applicableEventIds.length > 0 &&
    !coupon.applicableEventIds.includes(opts.eventId)
  ) {
    return {
      valid: false,
      coupon,
      baseFeePkr,
      discountPkr: 0,
      finalFeePkr: baseFeePkr,
      error: `Coupon "${coupon.code}" does not apply to this game.`,
    };
  }

  if (
    coupon.maxUses !== null &&
    typeof opts.usedCount === "number" &&
    opts.usedCount >= coupon.maxUses
  ) {
    return {
      valid: false,
      coupon,
      baseFeePkr,
      discountPkr: 0,
      finalFeePkr: baseFeePkr,
      error: `Coupon "${coupon.code}" has reached its usage limit.`,
    };
  }

  if (baseFeePkr <= 0) {
    return {
      valid: false,
      coupon,
      baseFeePkr: 0,
      discountPkr: 0,
      finalFeePkr: 0,
      error: "This registration is already free.",
    };
  }

  const discountPkr =
    coupon.discountType === "percent"
      ? Math.min(baseFeePkr, Math.round((baseFeePkr * coupon.discountValue) / 100))
      : Math.min(baseFeePkr, coupon.discountValue);

  const finalFeePkr = Math.max(0, baseFeePkr - discountPkr);

  return {
    valid: true,
    coupon,
    baseFeePkr,
    discountPkr,
    finalFeePkr,
    error: null,
  };
}

export function formatCouponTag(code: string, discountPkr: number): string {
  return `[COUPON:${normalizeCouponCode(code)} -PKR ${Math.max(0, Math.round(discountPkr))}]`;
}

export function extractCouponCodeFromNotes(
  notes: string | null | undefined
): string | null {
  if (!notes) return null;
  const m = notes.match(/\[COUPON:([A-Z0-9_-]+)/i);
  return m ? normalizeCouponCode(m[1]) : null;
}

export function formatCouponLabel(coupon: Pick<GamathonCoupon, "discountType" | "discountValue">): string {
  return coupon.discountType === "percent"
    ? `${coupon.discountValue}% off`
    : `PKR ${coupon.discountValue.toLocaleString("en-PK")} off`;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asInt(value: unknown, fallback: number, min = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.round(n));
}

function asStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return fallback;
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function sanitizeRuleBook(raw: unknown): EventRuleBook | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const pdfHref = asString(obj.pdfHref);
  if (!pdfHref) return undefined;

  const fallbackFilename =
    pdfHref.split("/").pop()?.split("?")[0] || "rule-book.pdf";

  return {
    pdfHref,
    pdfFilename: asString(obj.pdfFilename) || fallbackFilename,
  };
}

function sanitizeEventInfo(
  raw: unknown,
  fallback: GamathonEventInfo
): GamathonEventInfo {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const obj = raw as Record<string, unknown>;

  const targetIso =
    asString(obj.targetIso, fallback.targetIso) || fallback.targetIso;
  const derivedDates = deriveEventDateLabels(targetIso);

  const rawDeadlineIso =
    asString(obj.registrationDeadlineIso) ||
    parseDeadlineLabelToIso(asString(obj.registrationDeadlineLabel)) ||
    fallback.registrationDeadlineIso ||
    "";
  const derivedDeadline = rawDeadlineIso
    ? deriveDeadlineLabels(rawDeadlineIso)
    : null;

  const venue = asString(obj.venue, fallback.venue) || fallback.venue;

  return {
    targetIso,
    dateLabel:
      derivedDates?.dateLabel ||
      asString(obj.dateLabel, fallback.dateLabel) ||
      fallback.dateLabel,
    shortDateLabel:
      derivedDates?.shortDateLabel ||
      asString(obj.shortDateLabel, fallback.shortDateLabel) ||
      fallback.shortDateLabel,
    registrationDeadlineIso:
      derivedDeadline?.registrationDeadlineIso ||
      fallback.registrationDeadlineIso,
    registrationDeadlineLabel:
      derivedDeadline?.registrationDeadlineLabel ||
      asString(
        obj.registrationDeadlineLabel,
        fallback.registrationDeadlineLabel
      ) ||
      fallback.registrationDeadlineLabel,
    shortDeadlineLabel:
      derivedDeadline?.shortDeadlineLabel ||
      asString(obj.shortDeadlineLabel, fallback.shortDeadlineLabel) ||
      fallback.shortDeadlineLabel,
    venue,
    shortVenue: deriveShortVenue(venue) || fallback.shortVenue,
    whatsappGroupUrl: asString(obj.whatsappGroupUrl, fallback.whatsappGroupUrl),
    stallsAllowed: asBoolean(obj.stallsAllowed, fallback.stallsAllowed),
    stallsContactPhone: asString(
      obj.stallsContactPhone,
      fallback.stallsContactPhone
    ),
    stallsHeadline:
      asString(obj.stallsHeadline, fallback.stallsHeadline) ||
      fallback.stallsHeadline,
    stallsDescription:
      asString(obj.stallsDescription, fallback.stallsDescription) ||
      fallback.stallsDescription,
  };
}

function sanitizePayment(
  raw: unknown,
  fallback: PaymentTreasuryConfig
): PaymentTreasuryConfig {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const obj = raw as Record<string, unknown>;
  return {
    qrImagePath: asString(obj.qrImagePath, fallback.qrImagePath),
    providerName: asString(obj.providerName, fallback.providerName),
    accountTitle: asString(obj.accountTitle, fallback.accountTitle),
    accountNumber: asString(obj.accountNumber, fallback.accountNumber),
  };
}

function sanitizeTournament(
  raw: unknown,
  eventInfo: GamathonEventInfo,
  payment: PaymentTreasuryConfig,
  index: number
): ChapterEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const name = asString(obj.name);
  if (!name) return null;

  const slug = slugifyGameSlug(name);
  if (!slug) return null;

  const id = asString(obj.id) || `gamathon-${slug}`;

  const rawMode = asString(obj.teamMode);
  const fallbackMin = rawMode === "duo" ? 2 : rawMode === "squad" ? 4 : 1;
  const minTeamSize = Math.min(10, asInt(obj.minTeamSize, fallbackMin, 1));
  const maxTeamSize = Math.min(
    10,
    Math.max(minTeamSize, asInt(obj.maxTeamSize, minTeamSize, 1))
  );
  const teamMode = deriveTeamMode(minTeamSize, maxTeamSize);

  const feeIsTbd = asBoolean(obj.feeIsTbd, false);
  const feePkr = feeIsTbd ? 0 : asInt(obj.feePkr, 0, 0);
  const interUniversity = asBoolean(obj.interUniversity, true);
  const sponsored = asBoolean(obj.sponsored, false);

  const eligibilityLabel = deriveEligibilityLabel(interUniversity);
  const feeNote = deriveFeeNote({
    feeIsTbd,
    feePkr,
    interUniversity,
    teamMode,
    providerName: payment.providerName,
  });
  const image = asString(obj.image) || "/gamathon/covers/tekken-7.jpg";
  const accentHex = /^#[0-9a-fA-F]{6}$/.test(asString(obj.accentHex))
    ? asString(obj.accentHex)
    : pickGameAccent(index);

  const requiresGameTag = asBoolean(obj.requiresGameTag, false);
  const gameTagOptional =
    requiresGameTag && asBoolean(obj.gameTagOptional, false);
  const gameTagNumericOnly =
    requiresGameTag && asBoolean(obj.gameTagNumericOnly, false);
  const ruleBook = sanitizeRuleBook(obj.ruleBook);
  const gameDateLabel =
    deriveEventDateLabels(eventInfo.targetIso)?.gameDateLabel ||
    eventInfo.dateLabel;

  return {
    id,
    slug,
    category: "gamathon",
    name,
    shortName: name,
    subtitle: asString(obj.subtitle) || `${name} · Gamathon 4.0 Tournament`,
    dateLabel: gameDateLabel,
    venue: eventInfo.venue,
    formatLabel: deriveFormatLabel(minTeamSize, maxTeamSize),
    teamMode,
    minTeamSize,
    maxTeamSize,
    feePkr,
    feeNote,
    feeIsConfigurablePlaceholder: false,
    feeIsTbd,
    sponsored,
    sponsorLogo: asString(obj.sponsorLogo) || undefined,
    interUniversity,
    eligibilityLabel,
    prizePoolOrPerks: asString(obj.prizePoolOrPerks),
    spotsLabel: "Open Bracket",
    accentHex,
    image,
    highlights: asStringArray(obj.highlights),
    rules: asStringArray(obj.rules),
    ruleBook,
    requiresGameTag,
    gameTagOptional: gameTagOptional || undefined,
    gameTagLabel: requiresGameTag
      ? asString(obj.gameTagLabel) || "In-Game Name / UID"
      : undefined,
    gameTagPlaceholder: requiresGameTag
      ? asString(obj.gameTagPlaceholder) || "PlayerTag"
      : undefined,
    gameTagNumericOnly: gameTagNumericOnly || undefined,
  };
}

/**
 * Validates and normalizes an arbitrary payload into a safe GamathonConfig,
 * falling back to built-in defaults for any missing fields.
 */
export function normalizeGamathonConfig(raw: unknown): GamathonConfig {
  const defaults = getDefaultGamathonConfig();
  if (!raw || typeof raw !== "object") return defaults;
  const obj = raw as Record<string, unknown>;

  const eventInfo = sanitizeEventInfo(obj.eventInfo, defaults.eventInfo);
  const payment = sanitizePayment(obj.payment, defaults.payment);

  let tournaments: ChapterEvent[] = [];
  if (Array.isArray(obj.tournaments)) {
    const seenIds = new Set<string>();
    const seenSlugs = new Set<string>();
    const parsed: ChapterEvent[] = [];

    for (let i = 0; i < obj.tournaments.length; i++) {
      const item = sanitizeTournament(obj.tournaments[i], eventInfo, payment, i);
      if (!item) continue;
      if (seenSlugs.has(item.slug) || seenIds.has(item.id)) continue;
      seenSlugs.add(item.slug);
      seenIds.add(item.id);
      parsed.push(item);
    }

    tournaments = parsed;
  }

  let coupons: GamathonCoupon[] = [];
  if (Array.isArray(obj.coupons)) {
    const seenCodes = new Set<string>();
    const parsedCoupons: GamathonCoupon[] = [];
    for (let i = 0; i < obj.coupons.length; i++) {
      const item = sanitizeCoupon(obj.coupons[i], i);
      if (!item || seenCodes.has(item.code)) continue;
      seenCodes.add(item.code);
      parsedCoupons.push(item);
    }
    coupons = parsedCoupons;
  }

  return {
    eventInfo,
    payment,
    tournaments,
    coupons,
  };
}

export function createBlankGameTemplate(
  eventInfo: GamathonEventInfo,
  existingCount = 0
): ChapterEvent {
  const gameDateLabel =
    deriveEventDateLabels(eventInfo.targetIso)?.gameDateLabel ||
    eventInfo.dateLabel;
  return {
    id: `gamathon-new-${Date.now().toString(36)}`,
    slug: "",
    category: "gamathon",
    name: "",
    shortName: "",
    subtitle: "",
    dateLabel: gameDateLabel,
    venue: eventInfo.venue,
    formatLabel: deriveFormatLabel(1, 1),
    teamMode: "solo",
    minTeamSize: 1,
    maxTeamSize: 1,
    feePkr: 300,
    feeNote: deriveFeeNote({
      feeIsTbd: false,
      feePkr: 300,
      interUniversity: true,
      teamMode: "solo",
    }),
    feeIsConfigurablePlaceholder: false,
    feeIsTbd: false,
    sponsored: false,
    interUniversity: true,
    eligibilityLabel: deriveEligibilityLabel(true),
    prizePoolOrPerks: "",
    spotsLabel: "Open Bracket",
    accentHex: pickGameAccent(existingCount),
    image: "",
    highlights: [],
    rules: [],
    requiresGameTag: false,
  };
}
