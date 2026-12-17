import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { MembershipStatus } from "@/lib/supabase/types";

const NO_STORE = { "Cache-Control": "no-store" };
const STATUSES: MembershipStatus[] = ["PENDING", "SHORTLISTED", "ACCEPTED", "REJECTED"];

/** Join-society applications for the admin Members page. */
export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "members:manage",
  });
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503, headers: NO_STORE });
  }

  const { data, error } = await supabase
    .from("membership_applications")
    .select("*")
    .order("submitted_at", { ascending: false })
    .limit(2000);

  if (error) {
    console.error("[admin] GET /api/admin/members error:", error);
    return NextResponse.json({ error: "Could not load applications." }, { status: 500, headers: NO_STORE });
  }

  const applications = (data ?? []).map((row) => ({
    id: row.id,
    memberCode: row.member_code,
    submittedAt: row.submitted_at,
    wing: row.wing,
    wingLabel: row.wing_label,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    rollNumber: row.roll_number,
    department: row.department,
    semester: row.semester,
    portfolioUrl: row.portfolio_url,
    motivation: row.motivation,
    status: row.status,
  }));

  return NextResponse.json({ ok: true, applications }, { headers: NO_STORE });
}

export async function PATCH(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "members:manage",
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
  const status = body?.status as MembershipStatus;
  if (!id || !STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid application update." }, { status: 400, headers: NO_STORE });
  }

  const { error } = await supabase
    .from("membership_applications")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("[admin] PATCH /api/admin/members error:", error);
    return NextResponse.json({ error: "Could not update application." }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
