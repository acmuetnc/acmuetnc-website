import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { UET_NEW_CAMPUS_LABEL } from "@/data/contact";
import { findRegisterableEventById } from "@/lib/gamathon-config";
import {
  evaluateGamathonCoupon,
  formatCouponTag,
  normalizeCouponCode,
} from "@/lib/gamathon-config-types";
import {
  getSupabaseAdmin,
  PAYMENT_PROOFS_BUCKET,
} from "@/lib/supabase/admin";
import type { DiscountType, PaymentMethod } from "@/lib/supabase/types";
import { logoAttachment } from "@/lib/email-logo";
import {
  CHAPTER_INFO_EMAIL,
  getRegistrationNotificationRecipients,
  sendChapterEmail,
} from "@/lib/mailer";
import {
  LOCAL_PROOFS_DIR,
  countCouponUses,
  readLocalRecords,
  writeLocalRecords,
  type RegistrationView,
  type StoredRegistrationRecord,
} from "@/lib/registration-store";
import {
  buildReviewUrl,
  createReviewToken,
  getSiteOrigin,
} from "@/lib/registration-review-token";
import {
  buildAttendeeReceivedEmail,
  buildManagerEmail,
} from "@/lib/registration-emails";

const ALLOWED_PROOF_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);
const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB

export async function GET() {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("event_registrations")
      .select("event_id");

    if (error) {
      console.error("Supabase GET /api/registrations error:", error);
      return NextResponse.json(
        { error: "Could not load registration counts from Supabase." },
        { status: 500 }
      );
    }

    const countsByEvent: Record<string, number> = {};
    for (const row of data ?? []) {
      countsByEvent[row.event_id] = (countsByEvent[row.event_id] ?? 0) + 1;
    }

    return NextResponse.json({
      totalRegistrations: data?.length ?? 0,
      countsByEvent,
      storageBackend: "supabase",
    });
  }

  const records = await readLocalRecords();
  const countsByEvent: Record<string, number> = {};
  for (const record of records) {
    countsByEvent[record.eventId] = (countsByEvent[record.eventId] ?? 0) + 1;
  }

  return NextResponse.json({
    totalRegistrations: records.length,
    countsByEvent,
    storageBackend: "local",
  });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const eventId = String(formData.get("eventId") ?? "").trim();
    const trackId = String(formData.get("trackId") ?? "").trim() || null;
    const fullName = String(formData.get("fullName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const university = String(formData.get("university") ?? "").trim();
    const rollNumber = String(formData.get("rollNumber") ?? "").trim();
    const teamName = String(formData.get("teamName") ?? "").trim() || null;
    const gameTag = String(formData.get("gameTag") ?? "").trim() || null;
    const paymentTid = String(formData.get("paymentTid") ?? "").trim() || null;
    const paymentSender =
      String(formData.get("paymentSender") ?? "").trim() || null;
    const rawCouponCode = String(formData.get("couponCode") ?? "").trim();
    const teammatesRaw = String(formData.get("teammates") ?? "").trim();
    const teammates = teammatesRaw
      ? teammatesRaw
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

    const { event, config } = await findRegisterableEventById(eventId);
    if (!event) {
      return NextResponse.json(
        { error: "Selected event or tournament bracket was not found." },
        { status: 400 }
      );
    }

    const isUetNewCampusOnly = !event.interUniversity;
    const resolvedUniversity = isUetNewCampusOnly
      ? UET_NEW_CAMPUS_LABEL
      : university;

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter the participant or team captain's full name." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address for your Event Pass." },
        { status: 400 }
      );
    }

    if (!phone || phone.replace(/\D/g, "").length < 10) {
      return NextResponse.json(
        {
          error:
            "Please provide a valid WhatsApp / mobile number (at least 10 digits).",
        },
        { status: 400 }
      );
    }

    if (!resolvedUniversity || resolvedUniversity.length < 2) {
      return NextResponse.json(
        { error: "Please specify your university or campus name." },
        { status: 400 }
      );
    }

    if (isUetNewCampusOnly) {
      if (!rollNumber || rollNumber.length < 3) {
        return NextResponse.json(
          {
            error:
              "Please enter a valid UET New Campus registration / roll number (e.g. 2024-CS-412).",
          },
          { status: 400 }
        );
      }

      const campusConfirmed =
        String(formData.get("campusEligibilityConfirmed") ?? "").trim() ===
        "true";
      if (!campusConfirmed) {
        return NextResponse.json(
          {
            error: `Please confirm that you are an active student of ${UET_NEW_CAMPUS_LABEL}.`,
          },
          { status: 400 }
        );
      }
    }

    if (event.teamMode === "squad" && (!teamName || teamName.length < 2)) {
      return NextResponse.json(
        { error: `Please enter a squad or team name for ${event.shortName}.` },
        { status: 400 }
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
        { error: `Please enter your ${tagLabel}.` },
        { status: 400 }
      );
    }

    if (event.teamMode !== "solo") {
      if (teammates.length < requiredTeammates) {
        return NextResponse.json(
          {
            error: numericUidOnly
              ? `${event.shortName} requires at least ${event.minTeamSize} players. Please enter ${requiredTeammates} teammate ${tagLabel}${requiredTeammates === 1 ? "" : "s"}.`
              : `${event.shortName} requires at least ${event.minTeamSize} players (${requiredTeammates} teammate${requiredTeammates === 1 ? "" : "s"} plus captain).`,
          },
          { status: 400 }
        );
      }
      if (teammates.length > maxTeammates) {
        return NextResponse.json(
          {
            error: `${event.shortName} allows at most ${event.maxTeamSize} players per entry.`,
          },
          { status: 400 }
        );
      }
    }

    if (numericUidOnly) {
      if (!gameTag || !/^\d{8,12}$/.test(gameTag)) {
        return NextResponse.json(
          {
            error: `Please enter only a numeric ${tagLabel} (8–12 digits, no in-game name).`,
          },
          { status: 400 }
        );
      }
      if (teammates.some((uid) => !/^\d{8,12}$/.test(uid))) {
        return NextResponse.json(
          {
            error: `Each teammate entry must be a numeric ${tagLabel} only (8–12 digits, no names).`,
          },
          { status: 400 }
        );
      }
      const allUids = [gameTag, ...teammates];
      if (new Set(allUids).size !== allUids.length) {
        return NextResponse.json(
          {
            error: `Each player in your team must have a unique ${tagLabel}.`,
          },
          { status: 400 }
        );
      }
    }

    const selectedTrack = event.tracks?.find((t) => t.id === trackId) ?? null;
    const baseFeePkr = event.feeIsTbd
      ? 0
      : selectedTrack
        ? selectedTrack.feePkr
        : event.feePkr;

    let effectiveFeePkr = baseFeePkr;
    let appliedCouponCode: string | null = null;
    let couponNote: string | null = null;
    if (rawCouponCode && !event.feeIsTbd) {
      const normalizedCode = normalizeCouponCode(rawCouponCode);
      const usedCount = normalizedCode ? await countCouponUses(normalizedCode) : 0;
      const evalResult = evaluateGamathonCoupon({
        coupons: config.coupons,
        rawCode: rawCouponCode,
        eventId: event.id,
        baseFeePkr,
        usedCount,
      });
      if (!evalResult.valid || !evalResult.coupon) {
        return NextResponse.json(
          { error: evalResult.error || "Invalid coupon code." },
          { status: 400 }
        );
      }
      effectiveFeePkr = evalResult.finalFeePkr;
      if (evalResult.discountPkr > 0) {
        appliedCouponCode = normalizeCouponCode(evalResult.coupon.code);
        couponNote = formatCouponTag(evalResult.coupon.code, evalResult.discountPkr);
      }
    }

    const originalFeePkr = Math.max(baseFeePkr, effectiveFeePkr);
    const discountPkr = Math.max(0, originalFeePkr - effectiveFeePkr);
    const discountType: DiscountType =
      discountPkr > 0 && appliedCouponCode ? "COUPON" : "NONE";
    const couponCode = discountType === "COUPON" ? appliedCouponCode : null;

    const requiresPayment = !event.feeIsTbd && effectiveFeePkr > 0;
    const paymentMethod: PaymentMethod = requiresPayment
      ? "ONLINE_TRANSFER"
      : "FREE";

    let proofBuffer: Buffer | null = null;
    let proofMimeType: string | null = null;
    let proofExt: string | null = null;

    if (requiresPayment) {
      if (!paymentTid || paymentTid.length < 5) {
        return NextResponse.json(
          {
            error:
              "Please enter the Transaction ID (TID) from your payment receipt.",
          },
          { status: 400 }
        );
      }

      const proofEntry = formData.get("paymentProof");
      if (!(proofEntry instanceof File) || proofEntry.size === 0) {
        return NextResponse.json(
          {
            error:
              "Payment screenshot proof is required for paid registrations. Please upload your payment receipt image.",
          },
          { status: 400 }
        );
      }

      if (!ALLOWED_PROOF_TYPES.has(proofEntry.type)) {
        return NextResponse.json(
          {
            error:
              "Unsupported proof format. Please upload a PNG, JPG, or WebP screenshot.",
          },
          { status: 400 }
        );
      }

      if (proofEntry.size > MAX_PROOF_BYTES) {
        return NextResponse.json(
          {
            error:
              "Screenshot exceeds 5 MB limit. Please upload a smaller image.",
          },
          { status: 400 }
        );
      }

      proofMimeType =
        proofEntry.type === "image/jpg" ? "image/jpeg" : proofEntry.type;
      proofExt =
        proofMimeType === "image/png"
          ? "png"
          : proofMimeType === "image/webp"
            ? "webp"
            : "jpg";
      proofBuffer = Buffer.from(await proofEntry.arrayBuffer());
    }

    const prefix = event.category === "gamathon" ? "GM26" : "ACM26";
    const passCode = `${prefix}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const submittedAt = new Date().toISOString();
    const paymentStatus: StoredRegistrationRecord["paymentStatus"] =
      requiresPayment ? "PROOF_SUBMITTED_PENDING_VERIFY" : "FREE_CONFIRMED";

    const origin = getSiteOrigin(request.url);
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
      registrationSource: "ONLINE",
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
      paymentTid: requiresPayment ? paymentTid : null,
      paymentSender: requiresPayment ? paymentSender : null,
      createdBy: null,
      adminNotes: couponNote,
    };

    // 1) Attendee gets a confirmation styled like the site.
    // 2) Managers get the details + the payment screenshot attached, with
    //    Verify / Decline buttons (paid registrations only). Their decision
    //    emails the attendee from /api/registrations/review.
    const notifyChapterRegistration = async (hasProof: boolean) => {
      const proofFilename =
        hasProof && proofExt ? `${passCode}-payment-proof.${proofExt}` : null;
      const verifyToken = requiresPayment
        ? createReviewToken(passCode, "verify")
        : null;
      const declineToken = requiresPayment
        ? createReviewToken(passCode, "decline")
        : null;

      const emailCtx = { event, eventInfo: config.eventInfo };
      const attendeeEmail = buildAttendeeReceivedEmail(
        registration,
        origin,
        emailCtx
      );
      const managerEmail = buildManagerEmail(
        registration,
        origin,
        {
          hasProof,
          proofFilename,
          verifyUrl: verifyToken ? buildReviewUrl(origin, verifyToken) : null,
          declineUrl: declineToken ? buildReviewUrl(origin, declineToken) : null,
        },
        emailCtx
      );

      const attachments = [
        logoAttachment(),
        ...(hasProof && proofBuffer && proofFilename
          ? [
              {
                filename: proofFilename,
                content: proofBuffer,
                contentType: proofMimeType ?? undefined,
              },
            ]
          : []),
      ];

      const [registrantResult, ...chapterResults] = await Promise.all([
        sendChapterEmail({
          to: email,
          replyTo: CHAPTER_INFO_EMAIL,
          subject: attendeeEmail.subject,
          text: attendeeEmail.text,
          html: attendeeEmail.html,
          attachments: [logoAttachment()],
        }),
        ...getRegistrationNotificationRecipients().map((recipient) =>
          sendChapterEmail({
            to: recipient,
            replyTo: email,
            subject: managerEmail.subject,
            text: managerEmail.text,
            html: managerEmail.html,
            attachments,
          })
        ),
      ]);

      const allResults = [registrantResult, ...chapterResults];
      return {
        sent: allResults.every((r) => r.sent),
        configured: allResults.some((r) => r.configured),
        recipient: allResults
          .map((r) => r.recipient)
          .filter(Boolean)
          .join(", "),
        registrant: registrantResult,
        chapter: chapterResults,
      };
    };

    const supabase = getSupabaseAdmin();

    if (supabase) {
      let proofStoragePath: string | null = null;

      if (requiresPayment && proofBuffer && proofMimeType && proofExt) {
        proofStoragePath = `${event.id}/${passCode}.${proofExt}`;
        const { error: uploadError } = await supabase.storage
          .from(PAYMENT_PROOFS_BUCKET)
          .upload(proofStoragePath, proofBuffer, {
            contentType: proofMimeType,
            upsert: false,
          });

        if (uploadError) {
          console.error(
            "Supabase storage upload error (payment-proofs):",
            uploadError
          );
          return NextResponse.json(
            {
              error:
                "Could not upload your payment screenshot right now. Please try again.",
            },
            { status: 500 }
          );
        }
      }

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
          registration_source: "ONLINE",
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
          jazzcash_tid: requiresPayment ? paymentTid : null,
          jazzcash_sender: requiresPayment ? paymentSender : null,
          proof_storage_bucket: proofStoragePath ? PAYMENT_PROOFS_BUCKET : null,
          proof_storage_path: proofStoragePath,
          created_by: null,
          admin_notes: couponNote,
        });

      if (insertError) {
        console.error("Supabase insert event_registrations error:", insertError);
        if (proofStoragePath) {
          await supabase.storage
            .from(PAYMENT_PROOFS_BUCKET)
            .remove([proofStoragePath]);
        }
        return NextResponse.json(
          {
            error:
              "Could not record your registration in the database. Please try again.",
          },
          { status: 500 }
        );
      }

      const emailDelivery = await notifyChapterRegistration(
        Boolean(proofStoragePath)
      );

      return NextResponse.json(
        {
          ok: true,
          storageBackend: "supabase",
          emailDelivery,
          pass: {
            passCode,
            submittedAt,
            eventId: event.id,
            eventName: event.name,
            trackLabel: selectedTrack?.label ?? null,
            feePkr: effectiveFeePkr,
            paymentStatus,
            fullName,
            university: resolvedUniversity,
            teamName,
            gameTag,
            paymentTid: requiresPayment ? paymentTid : null,
            hasProofUpload: Boolean(proofStoragePath),
          },
        },
        { status: 201 }
      );
    }

    // Local filesystem fallback when Supabase env vars are not yet configured
    let savedProofRelative: string | null = null;
    if (requiresPayment && proofBuffer && proofExt) {
      await mkdir(LOCAL_PROOFS_DIR, { recursive: true });
      const fileSlug = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${proofExt}`;
      await writeFile(path.join(LOCAL_PROOFS_DIR, fileSlug), proofBuffer);
      savedProofRelative = `.data/registrations/proofs/${fileSlug}`;
    }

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
      registrationSource: "ONLINE",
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
      paymentTid: requiresPayment ? paymentTid : null,
      paymentSender: requiresPayment ? paymentSender : null,
      proofFilePath: savedProofRelative,
      createdBy: null,
      reviewNote: couponNote,
    };

    const existing = await readLocalRecords();
    existing.unshift(record);
    await writeLocalRecords(existing);

    const emailDelivery = await notifyChapterRegistration(
      Boolean(record.proofFilePath)
    );

    return NextResponse.json(
      {
        ok: true,
        storageBackend: "local",
        emailDelivery,
        pass: {
          passCode: record.passCode,
          submittedAt: record.submittedAt,
          eventId: record.eventId,
          eventName: record.eventName,
          trackLabel: record.trackLabel,
          feePkr: record.feePkr,
          paymentStatus: record.paymentStatus,
          fullName: record.fullName,
          university: record.university,
          teamName: record.teamName,
          gameTag: record.gameTag,
          paymentTid: record.paymentTid,
          hasProofUpload: Boolean(record.proofFilePath),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      {
        error:
          "Could not save your registration right now. Please check your connection and try again.",
      },
      { status: 500 }
    );
  }
}
