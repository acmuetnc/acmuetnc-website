import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import type {
  AdminAccessEntry,
  UnassignedAuthUser,
} from "@/components/admin/admin-types";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { isValidAdminRole } from "@/lib/admin-roles";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { AdminRole } from "@/lib/supabase/types";

const NO_STORE = { "Cache-Control": "no-store" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RoleRow {
  id: string;
  user_id: string | null;
  email: string;
  role: AdminRole;
  display_name: string | null;
  sponsored_game_ids: string[];
  active: boolean;
  granted_by: string | null;
  created_at: string;
  updated_at: string;
}

function sanitizeSponsoredIds(
  role: AdminRole,
  raw: unknown
): string[] {
  if (role !== "sponsor_viewer" || !Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((v) => (typeof v === "string" ? v.trim() : ""))
        .filter(Boolean)
    )
  );
}

function toAccessEntry(row: RoleRow, authUser?: User): AdminAccessEntry {
  return {
    id: row.id,
    userId: row.user_id ?? authUser?.id ?? null,
    email: row.email,
    role: row.role,
    displayName: row.display_name,
    sponsoredGameIds: Array.isArray(row.sponsored_game_ids)
      ? row.sponsored_game_ids
      : [],
    active: row.active,
    grantedBy: row.granted_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    authLinked: Boolean(authUser || row.user_id),
    lastSignInAt: authUser?.last_sign_in_at ?? null,
    emailConfirmed: Boolean(authUser?.email_confirmed_at),
  };
}

async function loadAccessDirectory() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const [{ data: roleRows, error: rolesErr }, authRes] = await Promise.all([
    supabase
      .from("admin_user_roles")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  if (rolesErr) {
    throw new Error(rolesErr.message);
  }
  if (authRes.error) {
    console.error("[admin/access] listUsers error:", authRes.error);
  }

  const authUsers = authRes.data?.users ?? [];
  const authById = new Map<string, User>();
  const authByEmail = new Map<string, User>();

  for (const u of authUsers) {
    authById.set(u.id, u);
    const em = (u.email ?? "").trim().toLowerCase();
    if (em) authByEmail.set(em, u);
  }

  const assignedEmails = new Set<string>();
  const assignedIds = new Set<string>();

  const entries: AdminAccessEntry[] = (roleRows ?? []).map((row) => {
    const emailKey = row.email.trim().toLowerCase();
    assignedEmails.add(emailKey);
    if (row.user_id) assignedIds.add(row.user_id);

    const matchedAuth =
      (row.user_id ? authById.get(row.user_id) : undefined) ??
      authByEmail.get(emailKey);

    if (matchedAuth) {
      assignedIds.add(matchedAuth.id);
    }

    return toAccessEntry(row, matchedAuth);
  });

  const unassignedAuthUsers: UnassignedAuthUser[] = authUsers
    .filter((u) => {
      const em = (u.email ?? "").trim().toLowerCase();
      return Boolean(em) && !assignedEmails.has(em) && !assignedIds.has(u.id);
    })
    .map((u) => ({
      id: u.id,
      email: u.email ?? "",
      lastSignInAt: u.last_sign_in_at ?? null,
      createdAt: u.created_at,
    }));

  return { entries, unassignedAuthUsers };
}

async function countActiveSuperAdmins(): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return 0;

  const { count, error } = await supabase
    .from("admin_user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "super_admin")
    .eq("active", true);

  if (error) {
    console.error("[admin/access] countActiveSuperAdmins error:", error);
    return 0;
  }

  return count ?? 0;
}

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "access:manage",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  try {
    const directory = await loadAccessDirectory();
    return NextResponse.json(
      { ok: true, ...directory },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin] GET /api/admin/access error:", err);
    return NextResponse.json(
      { error: "Could not load admin access directory." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function POST(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "access:manage",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503, headers: NO_STORE }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400, headers: NO_STORE }
    );
  }

  const role = body.role;
  if (!isValidAdminRole(role)) {
    return NextResponse.json(
      { error: "Please select a valid role." },
      { status: 400, headers: NO_STORE }
    );
  }

  const displayName =
    typeof body.displayName === "string"
      ? body.displayName.trim().slice(0, 80) || null
      : null;
  const active = typeof body.active === "boolean" ? body.active : true;
  const sponsoredGameIds = sanitizeSponsoredIds(role, body.sponsoredGameIds);
  const rawPassword = typeof body.password === "string" ? body.password : "";

  if (rawPassword && rawPassword.length < 8) {
    return NextResponse.json(
      { error: "Initial password must be at least 8 characters long." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { data: existingRole } = await supabase
    .from("admin_user_roles")
    .select("*")
    .eq("email", email)
    .maybeSingle();

  if (
    existingRole?.active &&
    existingRole.role === "super_admin" &&
    (role !== "super_admin" || !active)
  ) {
    const activeAdmins = await countActiveSuperAdmins();
    if (activeAdmins <= 1) {
      return NextResponse.json(
        { error: "At least one active Super Admin must remain." },
        { status: 400, headers: NO_STORE }
      );
    }
  }

  const { data: listData, error: listErr } =
    await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listErr) {
    console.error("[admin/access] listUsers error:", listErr);
  }

  let matchedAuthUser = (listData?.users ?? []).find(
    (u) => (u.email ?? "").trim().toLowerCase() === email
  );
  let authUserCreated = false;

  if (rawPassword) {
    if (matchedAuthUser) {
      return NextResponse.json(
        {
          error:
            "A Supabase Auth login already exists for this email. Leave password blank to assign a role, or have the user use Forgot Password.",
        },
        { status: 400, headers: NO_STORE }
      );
    }

    const { data: createdAuth, error: createErr } =
      await supabase.auth.admin.createUser({
        email,
        password: rawPassword,
        email_confirm: true,
      });

    if (createErr || !createdAuth?.user) {
      return NextResponse.json(
        {
          error:
            createErr?.message ||
            "Could not create Supabase Auth account for this email.",
        },
        { status: 400, headers: NO_STORE }
      );
    }

    matchedAuthUser = createdAuth.user;
    authUserCreated = true;
  }

  const { error: upsertErr } = await supabase
    .from("admin_user_roles")
    .upsert(
      {
        user_id: matchedAuthUser?.id ?? existingRole?.user_id ?? null,
        email,
        role,
        display_name: displayName,
        sponsored_game_ids: sponsoredGameIds,
        active,
        granted_by: auth.user.email,
      },
      { onConflict: "email" }
    );

  if (upsertErr) {
    console.error("[admin/access] upsert role error:", upsertErr);
    return NextResponse.json(
      { error: "Could not save role assignment." },
      { status: 500, headers: NO_STORE }
    );
  }

  try {
    const directory = await loadAccessDirectory();
    return NextResponse.json(
      { ok: true, authUserCreated, ...directory },
      { status: existingRole ? 200 : 201, headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin/access] reload error:", err);
    return NextResponse.json(
      { error: "Saved, but could not reload directory." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "access:manage",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503, headers: NO_STORE }
    );
  }

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json(
      { error: "Missing role entry ID." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { data: existing, error: findErr } = await supabase
    .from("admin_user_roles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (findErr) {
    return NextResponse.json(
      { error: "Could not look up role entry." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!existing) {
    return NextResponse.json(
      { error: "Role entry not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  const nextRole: AdminRole =
    body.role !== undefined
      ? isValidAdminRole(body.role)
        ? body.role
        : existing.role
      : existing.role;

  if (body.role !== undefined && !isValidAdminRole(body.role)) {
    return NextResponse.json(
      { error: "Invalid role." },
      { status: 400, headers: NO_STORE }
    );
  }

  const nextActive =
    typeof body.active === "boolean" ? body.active : existing.active;
  const nextDisplayName =
    body.displayName !== undefined
      ? typeof body.displayName === "string"
        ? body.displayName.trim().slice(0, 80) || null
        : null
      : existing.display_name;
  const nextSponsoredGameIds =
    nextRole !== "sponsor_viewer"
      ? []
      : body.sponsoredGameIds !== undefined
        ? sanitizeSponsoredIds(nextRole, body.sponsoredGameIds)
        : existing.sponsored_game_ids;

  if (
    existing.active &&
    existing.role === "super_admin" &&
    (nextRole !== "super_admin" || !nextActive)
  ) {
    const activeAdmins = await countActiveSuperAdmins();
    if (activeAdmins <= 1) {
      return NextResponse.json(
        { error: "At least one active Super Admin must remain." },
        { status: 400, headers: NO_STORE }
      );
    }
  }

  const { error: updateErr } = await supabase
    .from("admin_user_roles")
    .update({
      role: nextRole,
      active: nextActive,
      display_name: nextDisplayName,
      sponsored_game_ids: nextSponsoredGameIds,
      granted_by: auth.user.email,
    })
    .eq("id", id);

  if (updateErr) {
    console.error("[admin/access] PATCH error:", updateErr);
    return NextResponse.json(
      { error: "Could not update role assignment." },
      { status: 500, headers: NO_STORE }
    );
  }

  try {
    const directory = await loadAccessDirectory();
    return NextResponse.json({ ok: true, ...directory }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/access] reload after PATCH error:", err);
    return NextResponse.json(
      { error: "Updated, but could not reload directory." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "access:manage",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503, headers: NO_STORE }
    );
  }

  const url = new URL(request.url);
  let id = url.searchParams.get("id")?.trim() ?? "";
  if (!id) {
    const body = await request.json().catch(() => null);
    if (body && typeof body.id === "string") {
      id = body.id.trim();
    }
  }

  if (!id) {
    return NextResponse.json(
      { error: "Missing role entry ID." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { data: existing, error: findErr } = await supabase
    .from("admin_user_roles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (findErr) {
    return NextResponse.json(
      { error: "Could not look up role entry." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!existing) {
    return NextResponse.json(
      { error: "Role entry not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  if (existing.active && existing.role === "super_admin") {
    const activeAdmins = await countActiveSuperAdmins();
    if (activeAdmins <= 1) {
      return NextResponse.json(
        { error: "Cannot remove the last active Super Admin." },
        { status: 400, headers: NO_STORE }
      );
    }
  }

  const { error: deleteErr } = await supabase
    .from("admin_user_roles")
    .delete()
    .eq("id", id);

  if (deleteErr) {
    console.error("[admin/access] DELETE error:", deleteErr);
    return NextResponse.json(
      { error: "Could not remove role entry." },
      { status: 500, headers: NO_STORE }
    );
  }

  try {
    const directory = await loadAccessDirectory();
    return NextResponse.json({ ok: true, ...directory }, { headers: NO_STORE });
  } catch (err) {
    console.error("[admin/access] reload after DELETE error:", err);
    return NextResponse.json(
      { error: "Removed, but could not reload directory." },
      { status: 500, headers: NO_STORE }
    );
  }
}
