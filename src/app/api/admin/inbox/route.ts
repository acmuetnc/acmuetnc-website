import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { InquiryStatus } from "@/lib/supabase/types";

const NO_STORE = { "Cache-Control": "no-store" };
const STATUSES: InquiryStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "ARCHIVED"];

/** Contact-form inquiries for the admin Inbox. */
export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "inbox:manage",
  });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503, headers: NO_STORE });
  }

  const { data, error } = await supabase
    .from("contact_inquiries")
    .select("*")
    .order("submitted_at", { ascending: false })
    .limit(1000);

  if (error) {
    console.error("[admin] GET /api/admin/inbox error:", error);
    return NextResponse.json({ error: "Could not load inbox." }, { status: 500, headers: NO_STORE });
  }

  const inquiries = (data ?? []).map((row) => ({
    id: row.id,
    ticketCode: row.ticket_code,
    submittedAt: row.submitted_at,
    topic: row.topic,
    routedDesk: row.routed_desk,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    message: row.message,
    status: row.status,
  }));

  return NextResponse.json({ ok: true, inquiries }, { headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "inbox:manage",
  });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503, headers: NO_STORE });
  }

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const status = body?.status as InquiryStatus;
  if (!id || !STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid inquiry update." }, { status: 400, headers: NO_STORE });
  }

  const { error } = await supabase
    .from("contact_inquiries")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("[admin] PATCH /api/admin/inbox error:", error);
    return NextResponse.json({ error: "Could not update inquiry." }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
