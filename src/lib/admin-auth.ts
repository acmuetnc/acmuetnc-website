import type { ChapterEvent } from "@/data/events";
import {
  ROLE_META,
  hasAnyPermission,
  hasPermission,
  isValidAdminRole,
  type AdminPermission,
} from "@/lib/admin-roles";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { AdminRole } from "@/lib/supabase/types";

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  role: AdminRole;
  displayName: string | null;
  sponsoredGameIds: string[];
  permissions: AdminPermission[];
}

export type AdminAuthResult =
  | { ok: true; user: AuthenticatedAdmin }
  | { ok: false; status: number; error: string };

export interface VerifyAdminOptions {
  permission?: AdminPermission;
  anyPermission?: AdminPermission[];
}

/**
 * Resolves the exact set of sponsored Gamathon tournament IDs visible to a
 * sponsor_viewer account. Always enforces `event.sponsored === true` first, then
 * optionally narrows by the user's explicit `sponsoredGameIds`.
 */
export function resolveSponsoredEventIds(
  tournaments: ChapterEvent[],
  userSponsoredGameIds: string[]
): Set<string> {
  const sponsoredIds = new Set(
    tournaments.filter((t) => t.sponsored).map((t) => t.id)
  );
  if (!userSponsoredGameIds || userSponsoredGameIds.length === 0) {
    return sponsoredIds;
  }
  const scoped = new Set<string>();
  for (const id of userSponsoredGameIds) {
    if (sponsoredIds.has(id)) scoped.add(id);
  }
  return scoped;
}

/**
 * Verifies the Bearer JWT issued by Supabase Auth against Supabase's Auth API
 * (`auth.getUser(token)`), then resolves the user's active role from
 * `public.admin_user_roles` and checks required permissions.
 */
export async function verifyAdminRequest(
  request: Request,
  options?: VerifyAdminOptions
): Promise<AdminAuthResult> {
  const authHeader = request.headers.get("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Authentication required. Please sign in to the admin dashboard.",
    };
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      ok: false,
      status: 503,
      error:
        "Supabase server credentials (SUPABASE_SECRET_KEY) are not configured.",
    };
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return {
      ok: false,
      status: 401,
      error: "Session expired or invalid. Please sign in again.",
    };
  }

  const normalizedEmail = (data.user.email ?? "").trim().toLowerCase();

  let roleRow: {
    id: string;
    user_id: string | null;
    email: string;
    role: AdminRole;
    display_name: string | null;
    sponsored_game_ids: string[];
    active: boolean;
  } | null = null;

  const byUserId = await supabase
    .from("admin_user_roles")
    .select(
      "id, user_id, email, role, display_name, sponsored_game_ids, active"
    )
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (byUserId.error) {
    console.error("[admin-auth] Lookup by user_id error:", byUserId.error);
    return {
      ok: false,
      status: 500,
      error: "Could not verify admin role.",
    };
  }

  roleRow = byUserId.data;

  if (!roleRow && normalizedEmail) {
    const byEmail = await supabase
      .from("admin_user_roles")
      .select(
        "id, user_id, email, role, display_name, sponsored_game_ids, active"
      )
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (byEmail.error) {
      console.error("[admin-auth] Lookup by email error:", byEmail.error);
      return {
        ok: false,
        status: 500,
        error: "Could not verify admin role.",
      };
    }

    roleRow = byEmail.data;

    if (roleRow && !roleRow.user_id) {
      void supabase
        .from("admin_user_roles")
        .update({ user_id: data.user.id })
        .eq("id", roleRow.id);
    }
  }

  if (!roleRow || !roleRow.active || !isValidAdminRole(roleRow.role)) {
    return {
      ok: false,
      status: 403,
      error:
        "This account does not have an active admin role. Ask a Super Admin to grant access in Admin → Access.",
    };
  }

  const role = roleRow.role;
  const permissions = ROLE_META[role].permissions;

  if (options?.permission && !hasPermission(role, options.permission)) {
    return {
      ok: false,
      status: 403,
      error: `Your role (${ROLE_META[role].label}) does not have permission for this action.`,
    };
  }

  if (
    options?.anyPermission &&
    options.anyPermission.length > 0 &&
    !hasAnyPermission(role, options.anyPermission)
  ) {
    return {
      ok: false,
      status: 403,
      error: `Your role (${ROLE_META[role].label}) does not have permission for this action.`,
    };
  }

  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? roleRow.email,
      role,
      displayName: roleRow.display_name,
      sponsoredGameIds: Array.isArray(roleRow.sponsored_game_ids)
        ? roleRow.sponsored_game_ids
        : [],
      permissions,
    },
  };
}
