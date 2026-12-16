import { NextResponse } from "next/server";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import {
  CONTACT_TOPICS_BY_ID,
  resolveContactTopicDesk,
  type ContactTopicId,
} from "@/data/contact";
import { getHierarchyData } from "@/lib/hierarchy-config";
import { buildPositionsById } from "@/lib/hierarchy-config-types";
import { buildContactInquiryEmail } from "@/lib/chapter-emails";
import { logoAttachment } from "@/lib/email-logo";
import { CHAPTER_INFO_EMAIL, sendChapterEmail } from "@/lib/mailer";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const DATA_DIR = path.join(process.cwd(), ".data", "inquiries");
const INDEX_FILE = path.join(DATA_DIR, "records.json");

export interface StoredInquiryRecord {
  ticketCode: string;
  submittedAt: string;
  topic: ContactTopicId;
  routedDesk: string;
  fullName: string;
  email: string;
  phone: string | null;
  organization: string;
  message: string;
}

async function readLocalInquiries(): Promise<StoredInquiryRecord[]> {
  try {
    const raw = await readFile(INDEX_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { count, error } = await supabase
      .from("contact_inquiries")
      .select("id", { count: "exact", head: true });

    if (error) {
      console.error("Supabase GET /api/contact error:", error);
      return NextResponse.json(
        { error: "Could not load inquiry count from Supabase." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      totalInquiries: count ?? 0,
      storageBackend: "supabase",
    });
  }

  const records = await readLocalInquiries();
  return NextResponse.json({
    totalInquiries: records.length,
    storageBackend: "local",
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload. Please submit valid JSON." },
        { status: 400 }
      );
    }

    const rawTopic = String(body.topic ?? "").trim() as ContactTopicId;
    const topicMeta = CONTACT_TOPICS_BY_ID[rawTopic];
    if (!topicMeta) {
      return NextResponse.json(
        { error: "Please select a valid inquiry topic." },
        { status: 400 }
      );
    }

    const fullName = String(body.fullName ?? "").trim();
    const email = String(body.email ?? "").trim();
    const phone = String(body.phone ?? "").trim() || null;
    const organization = String(body.organization ?? "").trim();
    const message = String(body.message ?? "").trim();

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address for our reply." },
        { status: 400 }
      );
    }

    if (!organization || organization.length < 2) {
      return NextResponse.json(
        {
          error:
            "Please enter your university, student society, or organization name.",
        },
        { status: 400 }
      );
    }

    if (!message || message.length < 10) {
      return NextResponse.json(
        {
          error:
            "Please include a short message (at least 10 characters) describing how we can help.",
        },
        { status: 400 }
      );
    }

    const hierarchy = await getHierarchyData();
    const routedDesk = resolveContactTopicDesk(
      topicMeta,
      buildPositionsById(hierarchy.positions)
    );
    const ticketCode = `INQ-26-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const record: StoredInquiryRecord = {
      ticketCode,
      submittedAt: new Date().toISOString(),
      topic: topicMeta.id,
      routedDesk,
      fullName,
      email,
      phone,
      organization,
      message,
    };

    const supabase = getSupabaseAdmin();
    let storageBackend: "supabase" | "local" = "local";

    if (supabase) {
      const { error: insertError } = await supabase
        .from("contact_inquiries")
        .insert({
          ticket_code: record.ticketCode,
          submitted_at: record.submittedAt,
          topic: record.topic,
          routed_desk: record.routedDesk,
          full_name: record.fullName,
          email: record.email,
          phone: record.phone,
          organization: record.organization,
          message: record.message,
        });

      if (insertError) {
        console.error("Supabase insert contact_inquiries error:", insertError);
        return NextResponse.json(
          {
            error:
              "Could not record your inquiry in the database. Please try again in a moment.",
          },
          { status: 500 }
        );
      }

      storageBackend = "supabase";
    } else {
      await mkdir(DATA_DIR, { recursive: true });
      const existing = await readLocalInquiries();
      existing.unshift(record);
      await writeFile(INDEX_FILE, JSON.stringify(existing, null, 2), "utf8");
    }

    const notification = buildContactInquiryEmail({
      ticketCode: record.ticketCode,
      submittedAt: record.submittedAt,
      topicLabel: topicMeta.label,
      routedDesk: record.routedDesk,
      fullName: record.fullName,
      email: record.email,
      phone: record.phone,
      organization: record.organization,
      message: record.message,
    });

    const emailDelivery = await sendChapterEmail({
      to: CHAPTER_INFO_EMAIL,
      subject: notification.subject,
      replyTo: record.email,
      text: notification.text,
      html: notification.html,
      attachments: [logoAttachment()],
    });

    if (supabase && emailDelivery.sent) {
      await supabase
        .from("contact_inquiries")
        .update({ email_delivered: true })
        .eq("ticket_code", record.ticketCode);
    }

    return NextResponse.json(
      {
        ok: true,
        storageBackend,
        receipt: {
          ticketCode: record.ticketCode,
          submittedAt: record.submittedAt,
          topic: record.topic,
          routedDesk: record.routedDesk,
          fullName: record.fullName,
          email: record.email,
          organization: record.organization,
        },
        emailDelivery,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Contact inquiry error:", error);
    return NextResponse.json(
      {
        error:
          "Could not submit your inquiry right now. Please try again in a moment.",
      },
      { status: 500 }
    );
  }
}
