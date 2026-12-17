import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { logoAttachment } from "@/lib/email-logo";
import { CHAPTER_INFO_EMAIL, sendChapterEmail } from "@/lib/mailer";
import { buildAttendeeReviewEmail } from "@/lib/registration-emails";
import { findRegisterableEventById } from "@/lib/gamathon-config";
import { getSiteOrigin } from "@/lib/registration-review-token";
import {
  applyReviewDecision,
  findRegistration,
  type ReviewDecision,
} from "@/lib/registration-store";

const MAX_NOTE_LENGTH = 500;

export async function POST(
  request: Request,
  context: { params: Promise<{ passCode: string }> }
) {
  const auth = await verifyAdminRequest(request, {
    permission: "registrations:review",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { passCode } = await context.params;
  const cleanedCode = decodeURIComponent(passCode ?? "").trim().toUpperCase();
  if (!cleanedCode) {
    return NextResponse.json(
      { error: "Missing pass code." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: { decision?: unknown; note?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const decision = body.decision;
  if (decision !== "verify" && decision !== "decline") {
    return NextResponse.json(
      { error: 'Decision must be either "verify" or "decline".' },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rawNote = typeof body.note === "string" ? body.note.trim() : "";
  const note = rawNote ? rawNote.slice(0, MAX_NOTE_LENGTH) : null;

  const outcome = await applyReviewDecision(
    cleanedCode,
    decision as ReviewDecision,
    decision === "decline" ? note : null,
    {
      verifiedBy: auth.user.email,
      allowStatusChange: true,
    }
  );

  if (outcome === "not-found") {
    return NextResponse.json(
      { error: `Registration ${cleanedCode} was not found.` },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (outcome === "error") {
    return NextResponse.json(
      { error: "Could not save the decision to the database." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const updatedReg = await findRegistration(cleanedCode);
  if (!updatedReg) {
    return NextResponse.json(
      { error: "Registration could not be reloaded after update." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (outcome === "already-reviewed") {
    return NextResponse.json(
      {
        ok: true,
        alreadyInTargetState: true,
        registration: updatedReg,
        emailDelivery: { sent: false, configured: true, recipient: updatedReg.email },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const { event, config } = await findRegisterableEventById(updatedReg.eventId);
  const email = buildAttendeeReviewEmail(
    updatedReg,
    getSiteOrigin(request.url),
    decision as ReviewDecision,
    decision === "decline" ? note : null,
    { event, eventInfo: config.eventInfo }
  );

  const emailDelivery = await sendChapterEmail({
    to: updatedReg.email,
    replyTo: CHAPTER_INFO_EMAIL,
    subject: email.subject,
    text: email.text,
    html: email.html,
    attachments: [logoAttachment()],
  });

  return NextResponse.json(
    {
      ok: true,
      registration: updatedReg,
      emailDelivery,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
