import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { UET_NEW_CAMPUS_LABEL } from "@/data/contact";
import {
  resolveSponsoredEventIds,
  verifyAdminRequest,
} from "@/lib/admin-auth";
import { hasPermission } from "@/lib/admin-roles";
import { logoAttachment } from "@/lib/email-logo";
import {
  findRegisterableEventById,
  getGamathonConfigUncached,
} from "@/lib/gamathon-config";
import {
  evaluateGamathonCoupon,
  formatCouponTag,
  normalizeCouponCode,
} from "@/lib/gamathon-config-types";
import { CHAPTER_INFO_EMAIL, sendChapterEmail } from "@/lib/mailer";
import {
  buildAttendeeReceivedEmail,
  buildAttendeeReviewEmail,
} from "@/lib/registration-emails";
import { getSiteOrigin } from "@/lib/registration-review-token";
import {
  countCouponUses,
  listAllRegistrations,
  readLocalRecords,
  writeLocalRecords,
  type RegistrationView,
  type StoredRegistrationRecord,
} from "@/lib/registration-store";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  DiscountType,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/supabase/types";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request, {
    anyPermission: ["registrations:read", "registrations:read_sponsored"],
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  try {
    const { registrations: allRegistrations, storageBackend } =
      await listAllRegistrations();

    const sponsoredOnly = !hasPermission(
      auth.user.role,
      "registrations:read"
    );

    let registrations = allRegistrations;
    if (sponsoredOnly) {
      const { config } = await getGamathonConfigUncached();
      const allowedEventIds = resolveSponsoredEventIds(
        config.tournaments,
        auth.user.sponsoredGameIds
      );
      registrations = allRegistrations
        .filter((r) => allowedEventIds.has(r.eventId))
        .map((r) => ({
          ...r,
          paymentTid: null,
          paymentSender: null,
          hasProof: false,
          createdBy: null,
          verifiedBy: null,
          verifiedAt: null,
          adminNotes: null,
          originalFeePkr: r.feePkr,
          discountPkr: 0,
          discountType: "NONE",
          couponCode: null,
        }));
    }

    const stats = {
      total: registrations.length,
      pending: 0,
      verified: 0,
      freeConfirmed: 0,
      declined: 0,
      verifiedRevenuePkr: 0,
    };

    for (const r of registrations) {
      if (r.paymentStatus === "PROOF_SUBMITTED_PENDING_VERIFY") {
        stats.pending += 1;
      } else if (r.paymentStatus === "PAYMENT_VERIFIED") {
        stats.verified += 1;
        stats.verifiedRevenuePkr += r.feePkr;
      } else if (r.paymentStatus === "FREE_CONFIRMED") {
        stats.freeConfirmed += 1;
      } else if (r.paymentStatus === "PAYMENT_REJECTED") {
        stats.declined += 1;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        adminEmail: auth.user.email,
        role: auth.user.role,
        sponsoredOnly,
        storageBackend,
        stats,
        registrations,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin] GET /api/admin/registrations error:", err);
    return NextResponse.json(
      { error: "Could not load registrations from the database." },
      { status: 500, headers: NO_STORE }
    );
  }
}

interface ManualCashPayload {
  eventId?: unknown;
  trackId?: unknown;
  fullName?: unknown;
  email?: unknown;
  phone?: unknown;
  university?: unknown;
  rollNumber?: unknown;
  teamName?: unknown;
  teammates?: unknown;
  gameTag?: unknown;
  receiptNumber?: unknown;
  collectedBy?: unknown;
  couponCode?: unknown;
  adminNotes?: unknown;
  sendEmail?: unknown;
}

function asTrimmed(value: unknown, maxLen = 200): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

/**
 * POST /api/admin/registrations
 *
 * Core-team authenticated endpoint for manual on-campus cash desk registrations.
 * Records the participant directly as PAYMENT_VERIFIED (or FREE_CONFIRMED when fee = 0),
 * issues an official GM26/ACM26 pass code, and optionally emails the verified pass.
 */
export async function POST(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "registrations:create_manual",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  let body: ManualCashPayload;
  try {
    body = (await request.json()) as ManualCashPayload;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    const eventId = asTrimmed(body.eventId, 120);
    const trackId = asTrimmed(body.trackId, 120) || null;
    const fullName = asTrimmed(body.fullName, 120);
    const email = asTrimmed(body.email, 160);
    const phone = asTrimmed(body.phone, 40);
    const universityInput = asTrimmed(body.university, 140);
    const rollNumber = asTrimmed(body.rollNumber, 60);
    const teamName = asTrimmed(body.teamName, 100) || null;
    const gameTag = asTrimmed(body.gameTag, 80) || null;
    const receiptNumber = asTrimmed(body.receiptNumber, 60);
    const collectedBy = asTrimmed(body.collectedBy, 100);
    const rawCouponCode = asTrimmed(body.couponCode, 40);
    const rawAdminNotes = asTrimmed(body.adminNotes, 420) || null;
    const sendEmail = body.sendEmail !== false;

    const teammates: string[] = Array.isArray(body.teammates)
      ? body.teammates
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
          .slice(0, 10)
      : typeof body.teammates === "string"
        ? body.teammates
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, 10)
        : [];

    const { event, config } = await findRegisterableEventById(eventId);
    if (!event) {
      return NextResponse.json(
        { error: "Selected game or tournament bracket was not found." },
        { status: 400, headers: NO_STORE }
      );
    }

    const isUetNewCampusOnly = !event.interUniversity;
    const resolvedUniversity = isUetNewCampusOnly
      ? UET_NEW_CAMPUS_LABEL
      : universityInput || UET_NEW_CAMPUS_LABEL;

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter the participant or team captain's full name." },
        { status: 400, headers: NO_STORE }
      );
    }

    const hasValidEmail = Boolean(email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    if (sendEmail && !hasValidEmail) {
      return NextResponse.json(
        {
          error:
            "Enter a valid email address to send the pass, or turn off 'Send pass email' for walk-in without email.",
        },
        { status: 400, headers: NO_STORE }
      );
    }
    if (email && !hasValidEmail) {
      return NextResponse.json(
        { error: "Please enter a valid email address or leave it blank." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (!phone || phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid WhatsApp / mobile number (at least 10 digits).",
        },
        { status: 400, headers: NO_STORE }
      );
    }

    if (isUetNewCampusOnly && (!rollNumber || rollNumber.length < 3)) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid UET New Campus roll / registration number (e.g. 2024-CS-412).",
        },
        { status: 400, headers: NO_STORE }
      );
    }

    if (event.teamMode === "squad" && (!teamName || teamName.length < 2)) {
      return NextResponse.json(
        { error: `Please enter a squad or team name for ${event.shortName}.` },
        { status: 400, headers: NO_STORE }
      );
    }

    const isGameTagRequired = Boolean(
      event.requiresGameTag && !event.gameTagOptional
    );
    const numericUidOnly = Boolean(
      event.requiresGameTag && event.gameTagNumericOnly
    );
    const tagLabel = event.gameTagLabel || "In-Game ID";
    const requiredTeammates = Math.max(0, event.minTeamSize - 1);
    const maxTeammates = Math.max(0, event.maxTeamSize - 1);

    if (isGameTagRequired && !gameTag) {
      return NextResponse.json(
        { error: `Please enter the captain's ${tagLabel}.` },
        { status: 400, headers: NO_STORE }
      );
    }

    if (event.teamMode !== "solo") {
      if (teammates.length < requiredTeammates) {
        return NextResponse.json(
          {
            error: numericUidOnly
              ? `${event.shortName} requires at least ${event.minTeamSize} players. Enter ${requiredTeammates} teammate ${tagLabel}${requiredTeammates === 1 ? "" : "s"}.`
              : `${event.shortName} requires at least ${event.minTeamSize} players (${requiredTeammates} teammate${requiredTeammates === 1 ? "" : "s"} plus captain).`,
          },
          { status: 400, headers: NO_STORE }
        );
      }
      if (teammates.length > maxTeammates) {
        return NextResponse.json(
          {
            error: `${event.shortName} allows at most ${event.maxTeamSize} players per entry.`,
          },
          { status: 400, headers: NO_STORE }
        );
      }
    }

    if (numericUidOnly) {
      if (!gameTag || !/^\d{8,12}$/.test(gameTag)) {
        return NextResponse.json(
          {
            error: `Enter a numeric ${tagLabel} only (8–12 digits, no in-game name).`,
          },
          { status: 400, headers: NO_STORE }
        );
      }
      if (teammates.some((uid) => !/^\d{8,12}$/.test(uid))) {
        return NextResponse.json(
          {
            error: `Each teammate entry must be a numeric ${tagLabel} only (8–12 digits).`,
          },
          { status: 400, headers: NO_STORE }
        );
      }
      const allUids = [gameTag, ...teammates];
      if (new Set(allUids).size !== allUids.length) {
        return NextResponse.json(
          { error: `Each player must have a unique ${tagLabel}.` },
          { status: 400, headers: NO_STORE }
        );
      }
    }

    const selectedTrack = event.tracks?.find((t) => t.id === trackId) ?? null;
    const defaultFeePkr = event.feeIsTbd
      ? 0
      : selectedTrack
        ? selectedTrack.feePkr
        : event.feePkr;

    let effectiveFeePkr = defaultFeePkr;
    let appliedCouponCode: string | null = null;
    let couponTag: string | null = null;

    if (rawCouponCode) {
      const normalizedCode = normalizeCouponCode(rawCouponCode);
      const usedCount = normalizedCode ? await countCouponUses(normalizedCode) : 0;
      const evalResult = evaluateGamathonCoupon({
        coupons: config.coupons,
        rawCode: rawCouponCode,
        eventId: event.id,
        baseFeePkr: defaultFeePkr,
        usedCount,
      });
      if (!evalResult.valid || !evalResult.coupon) {
        return NextResponse.json(
          { error: evalResult.error || "Invalid coupon code." },
          { status: 400, headers: NO_STORE }
        );
      }
      effectiveFeePkr = evalResult.finalFeePkr;
      if (evalResult.discountPkr > 0) {
        appliedCouponCode = normalizeCouponCode(evalResult.coupon.code);
        couponTag = formatCouponTag(evalResult.coupon.code, evalResult.discountPkr);
      }
    }

    const originalFeePkr = Math.max(defaultFeePkr, effectiveFeePkr);
    const discountPkr = Math.max(0, originalFeePkr - effectiveFeePkr);
    const discountType: DiscountType =
      discountPkr > 0 && appliedCouponCode ? "COUPON" : "NONE";
    const couponCode = discountType === "COUPON" ? appliedCouponCode : null;
    const paymentMethod: PaymentMethod = effectiveFeePkr > 0 ? "CASH" : "FREE";

    const adminNotes =
      [couponTag, rawAdminNotes].filter(Boolean).join(" · ") || null;

    const prefix = event.category === "gamathon" ? "GM26" : "ACM26";
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    const passCode = `${prefix}-${suffix}`;
    const submittedAt = new Date().toISOString();
    const paymentStatus: PaymentStatus =
      effectiveFeePkr > 0 ? "PAYMENT_VERIFIED" : "FREE_CONFIRMED";

    const cleanedReceipt = receiptNumber.replace(/^cash[\s·:-]*/i, "").trim();
    const paymentTid =
      effectiveFeePkr > 0
        ? cleanedReceipt
          ? `CASH · ${cleanedReceipt.toUpperCase()}`
          : `CASH-${suffix}`
        : null;
    const collectorLabel = collectedBy || auth.user.email;
    const paymentSender =
      effectiveFeePkr > 0 ? `Cash desk · ${collectorLabel}` : null;

    const registration: RegistrationView = {
      passCode,
      submittedAt,
      eventId: event.id,
      eventName: event.name,
      category: event.category,
      trackLabel: selectedTrack?.label ?? null,
      feePkr: effectiveFeePkr,
      originalFeePkr,
      discountPkr,
      discountType,
      couponCode,
      registrationSource: "ADMIN_MANUAL",
      paymentMethod,
      paymentStatus,
      fullName,
      email,
      phone,
      university: resolvedUniversity,
      rollNumber,
      teamName,
      teammates,
      gameTag,
      paymentTid,
      paymentSender,
      hasProof: false,
      createdBy: auth.user.email,
      verifiedBy: auth.user.email,
      verifiedAt: submittedAt,
      adminNotes,
    };

    let storageBackend: "supabase" | "local" = "local";
    const supabase = getSupabaseAdmin();

    if (supabase) {
      const { error: insertError } = await supabase
        .from("event_registrations")
        .insert({
          pass_code: passCode,
          submitted_at: submittedAt,
          event_id: event.id,
          event_name: event.name,
          category: event.category,
          track_id: selectedTrack?.id ?? null,
          track_label: selectedTrack?.label ?? null,
          fee_pkr: effectiveFeePkr,
          original_fee_pkr: originalFeePkr,
          discount_pkr: discountPkr,
          discount_type: discountType,
          coupon_code: couponCode,
          registration_source: "ADMIN_MANUAL",
          payment_method: paymentMethod,
          payment_status: paymentStatus,
          full_name: fullName,
          email,
          phone,
          university: resolvedUniversity,
          roll_number: rollNumber,
          team_name: teamName,
          teammates,
          game_tag: gameTag,
          jazzcash_tid: paymentTid,
          jazzcash_sender: paymentSender,
          proof_storage_bucket: null,
          proof_storage_path: null,
          created_by: auth.user.email,
          verified_by: auth.user.email,
          verified_at: submittedAt,
          admin_notes: adminNotes,
        });

      if (insertError) {
        console.error(
          "[admin] POST /api/admin/registrations Supabase insert error:",
          insertError
        );
        return NextResponse.json(
          { error: "Could not save cash registration to the database." },
          { status: 500, headers: NO_STORE }
        );
      }
      storageBackend = "supabase";
    } else {
      const record: StoredRegistrationRecord = {
        passCode,
        submittedAt,
        eventId: event.id,
        eventName: event.name,
        category: event.category,
        trackId: selectedTrack?.id ?? null,
        trackLabel: selectedTrack?.label ?? null,
        feePkr: effectiveFeePkr,
        originalFeePkr,
        discountPkr,
        discountType,
        couponCode,
        registrationSource: "ADMIN_MANUAL",
        paymentMethod,
        paymentStatus,
        fullName,
        email,
        phone,
        university: resolvedUniversity,
        rollNumber,
        teamName,
        teammates,
        gameTag,
        paymentTid,
        paymentSender,
        proofFilePath: null,
        createdBy: auth.user.email,
        verifiedBy: auth.user.email,
        reviewedAt: submittedAt,
        reviewNote: adminNotes,
      };
      const existing = await readLocalRecords();
      existing.unshift(record);
      await writeLocalRecords(existing);
    }

    let emailDelivery: {
      sent: boolean;
      configured: boolean;
      recipient: string;
      skipped?: boolean;
    } = {
      sent: false,
      configured: true,
      recipient: email,
      skipped: true,
    };

    if (sendEmail && hasValidEmail) {
      const origin = getSiteOrigin(request.url);
      const emailCtx = { event, eventInfo: config.eventInfo };
      const built =
        paymentStatus === "PAYMENT_VERIFIED"
          ? buildAttendeeReviewEmail(registration, origin, "verify", null, emailCtx)
          : buildAttendeeReceivedEmail(registration, origin, emailCtx);

      const sentResult = await sendChapterEmail({
        to: email,
        replyTo: CHAPTER_INFO_EMAIL,
        subject: built.subject,
        text: built.text,
        html: built.html,
        attachments: [logoAttachment()],
      });

      emailDelivery = {
        sent: sentResult.sent,
        configured: sentResult.configured,
        recipient: email,
        skipped: false,
      };
    }

    return NextResponse.json(
      {
        ok: true,
        storageBackend,
        registration,
        emailDelivery,
      },
      { status: 201, headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin] POST /api/admin/registrations error:", err);
    return NextResponse.json(
      { error: "Unexpected error while saving cash registration." },
      { status: 500, headers: NO_STORE }
    );
  }
}
