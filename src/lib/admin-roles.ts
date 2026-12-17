import type { AdminSection } from "@/components/admin/admin-types";
import type { AdminRole } from "@/lib/supabase/types";

export const ADMIN_ROLES: AdminRole[] = [
  "super_admin",
  "treasurer",
  "registration_desk",
  "sponsor_viewer",
];

export type AdminPermission =
  | "registrations:read"
  | "registrations:read_sponsored"
  | "registrations:review"
  | "registrations:proof"
  | "registrations:create_manual"
  | "gamathon:read"
  | "gamathon:write"
  | "inbox:manage"
  | "members:manage"
  | "access:manage";

export interface RoleMeta {
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  defaultSection: AdminSection;
  sections: AdminSection[];
  permissions: AdminPermission[];
}

export const ROLE_META: Record<AdminRole, RoleMeta> = {
  super_admin: {
    label: "Super Admin",
    shortLabel: "Admin",
    description:
      "Full console access: settings, games, coupons, roster, approvals, cash desk, and role management.",
    color: "#FF6B1A",
    defaultSection: "overview",
    sections: [
      "overview",
      "registrations",
      "cash-desk",
      "coupons",
      "gamathon",
      "inbox",
      "members",
      "access",
    ],
    permissions: [
      "registrations:read",
      "registrations:read_sponsored",
      "registrations:review",
      "registrations:proof",
      "registrations:create_manual",
      "gamathon:read",
      "gamathon:write",
      "inbox:manage",
      "members:manage",
      "access:manage",
    ],
  },
  treasurer: {
    label: "Treasurer",
    shortLabel: "Treasurer",
    description:
      "Verify or decline online payment proofs and inspect fee revenue across brackets.",
    color: "#34d399",
    defaultSection: "registrations",
    sections: ["overview", "registrations"],
    permissions: [
      "registrations:read",
      "registrations:review",
      "registrations:proof",
      "gamathon:read",
    ],
  },
  registration_desk: {
    label: "Registration Desk",
    shortLabel: "Reg Desk",
    description:
      "Register on-campus walk-in participants via Cash Desk and view passes.",
    color: "#38BDF8",
    defaultSection: "cash-desk",
    sections: ["cash-desk", "registrations"],
    permissions: [
      "registrations:read",
      "registrations:create_manual",
      "gamathon:read",
    ],
  },
  sponsor_viewer: {
    label: "Sponsor Portal",
    shortLabel: "Sponsor",
    description:
      "Read-only access strictly to registrations for sponsored games.",
    color: "#C9A3FF",
    defaultSection: "registrations",
    sections: ["registrations"],
    permissions: ["registrations:read_sponsored", "gamathon:read"],
  },
};

export function isValidAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && ADMIN_ROLES.includes(value as AdminRole);
}

export function hasPermission(
  role: AdminRole,
  permission: AdminPermission
): boolean {
  return ROLE_META[role].permissions.includes(permission);
}

export function hasAnyPermission(
  role: AdminRole,
  permissions: AdminPermission[]
): boolean {
  return permissions.some((p) => ROLE_META[role].permissions.includes(p));
}

export function canAccessSection(
  role: AdminRole,
  section: AdminSection
): boolean {
  return ROLE_META[role].sections.includes(section);
}

export function getDefaultSectionForRole(role: AdminRole): AdminSection {
  return ROLE_META[role].defaultSection;
}
