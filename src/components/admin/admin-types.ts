import type { AdminPermission } from "@/lib/admin-roles";
import type {
  AdminRole,
  DiscountType,
  InquiryStatus,
  MembershipStatus,
  PaymentMethod,
  PaymentStatus,
  RegistrationSource,
} from "@/lib/supabase/types";

export type AdminSection =
  | "overview"
  | "registrations"
  | "cash-desk"
  | "coupons"
  | "gamathon"
  | "inbox"
  | "members"
  | "access";

export const ADMIN_SECTIONS: AdminSection[] = [
  "overview",
  "registrations",
  "cash-desk",
  "coupons",
  "gamathon",
  "inbox",
  "members",
  "access",
];

export interface AdminProfile {
  id: string;
  email: string;
  role: AdminRole;
  displayName: string | null;
  sponsoredGameIds: string[];
  sections: AdminSection[];
  defaultSection: AdminSection;
  permissions: AdminPermission[];
}

export interface AdminAccessEntry {
  id: string;
  userId: string | null;
  email: string;
  role: AdminRole;
  displayName: string | null;
  sponsoredGameIds: string[];
  active: boolean;
  grantedBy: string | null;
  createdAt: string;
  updatedAt: string;
  authLinked: boolean;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
}

export interface UnassignedAuthUser {
  id: string;
  email: string;
  lastSignInAt: string | null;
  createdAt: string;
}

export interface AdminInquiry {
  id: string;
  ticketCode: string;
  submittedAt: string;
  topic: string;
  routedDesk: string;
  fullName: string;
  email: string;
  phone: string | null;
  organization: string;
  message: string;
  status: InquiryStatus;
}

export interface AdminApplication {
  id: string;
  memberCode: string;
  submittedAt: string;
  wing: string;
  wingLabel: string;
  fullName: string;
  email: string;
  phone: string;
  rollNumber: string;
  department: string;
  semester: string;
  portfolioUrl: string | null;
  motivation: string;
  status: MembershipStatus;
}

export const INQUIRY_META: Record<InquiryStatus, { label: string; color: string }> = {
  OPEN: { label: "New", color: "#FF6B1A" },
  IN_PROGRESS: { label: "In progress", color: "#6F8FFF" },
  RESOLVED: { label: "Resolved", color: "#34d399" },
  ARCHIVED: { label: "Archived", color: "#787878" },
};

export const MEMBERSHIP_META: Record<MembershipStatus, { label: string; color: string }> = {
  PENDING: { label: "New", color: "#FF6B1A" },
  SHORTLISTED: { label: "Shortlisted", color: "#C9A3FF" },
  ACCEPTED: { label: "Accepted", color: "#34d399" },
  REJECTED: { label: "Rejected", color: "#ef4444" },
};

export interface RegistrationNav {
  program?: string;
  status?: StatusFilter;
  bracket?: string;
}

export interface AdminRegistration {
  passCode: string;
  submittedAt: string;
  eventId: string;
  eventName: string;
  category: string;
  trackLabel: string | null;
  feePkr: number;
  originalFeePkr?: number;
  discountPkr?: number;
  discountType?: DiscountType;
  couponCode?: string | null;
  registrationSource?: RegistrationSource;
  paymentMethod?: PaymentMethod;
  paymentStatus: PaymentStatus;
  fullName: string;
  email: string;
  phone: string;
  university: string;
  rollNumber: string;
  teamName: string | null;
  teammates: string[];
  gameTag: string | null;
  paymentTid: string | null;
  paymentSender: string | null;
  hasProof?: boolean;
  createdBy?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  adminNotes?: string | null;
}

export type StatusFilter = "ALL" | PaymentStatus;
export type ViewMode = "grouped" | "flat";
export type StorageBackend = "supabase" | "local";

export const STATUS_META: Record<
  PaymentStatus,
  { label: string; dot: string; badge: string; color: string }
> = {
  PROOF_SUBMITTED_PENDING_VERIFY: {
    label: "To review",
    color: "#FF6B1A",
    dot: "bg-[#FF6B1A]",
    badge: "border-[#FF6B1A]/50 bg-[#FF6B1A]/12 text-[#FF8A47]",
  },
  PAYMENT_VERIFIED: {
    label: "Verified",
    color: "#34d399",
    dot: "bg-[#34d399]",
    badge: "border-[#34d399]/45 bg-[#10b981]/14 text-[#34d399]",
  },
  FREE_CONFIRMED: {
    label: "Free",
    color: "#C9A3FF",
    dot: "bg-[#9A46FF]",
    badge: "border-[#9A46FF]/50 bg-[#9A46FF]/14 text-[#C9A3FF]",
  },
  PAYMENT_REJECTED: {
    label: "Declined",
    color: "#ef4444",
    dot: "bg-[#ef4444]",
    badge: "border-[#ef4444]/50 bg-[#ef4444]/14 text-[#fca5a5]",
  },
};

export const STATUS_FILTERS: [StatusFilter, string][] = [
  ["PROOF_SUBMITTED_PENDING_VERIFY", "To review"],
  ["ALL", "All"],
  ["PAYMENT_VERIFIED", "Verified"],
  ["FREE_CONFIRMED", "Free"],
  ["PAYMENT_REJECTED", "Declined"],
];

export interface Tally {
  total: number;
  pending: number;
  verified: number;
  free: number;
  declined: number;
  revenuePkr: number;
}

/** Counts are computed per selection so every number is event-wise. */
export function tally(list: AdminRegistration[]): Tally {
  const t: Tally = {
    total: list.length,
    pending: 0,
    verified: 0,
    free: 0,
    declined: 0,
    revenuePkr: 0,
  };
  for (const r of list) {
    switch (r.paymentStatus) {
      case "PROOF_SUBMITTED_PENDING_VERIFY":
        t.pending += 1;
        break;
      case "PAYMENT_VERIFIED":
        t.verified += 1;
        t.revenuePkr += r.feePkr;
        break;
      case "FREE_CONFIRMED":
        t.free += 1;
        break;
      case "PAYMENT_REJECTED":
        t.declined += 1;
        break;
    }
  }
  return t;
}

export function matchesQuery(r: AdminRegistration, query: string): boolean {
  if (!query) return true;
  const haystack = [
    r.passCode,
    r.fullName,
    r.email,
    r.phone,
    r.university,
    r.rollNumber,
    r.eventName,
    r.trackLabel ?? "",
    r.teamName ?? "",
    r.gameTag ?? "",
    r.paymentTid ?? "",
    r.paymentSender ?? "",
    ...r.teammates,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string; color: string }
> = {
  ONLINE_TRANSFER: { label: "Online transfer", color: "#38BDF8" },
  CASH: { label: "Cash desk", color: "#34d399" },
  FREE: { label: "Free", color: "#C9A3FF" },
  COMPED: { label: "Comped", color: "#F59E0B" },
};

export const DISCOUNT_TYPE_META: Record<DiscountType, string> = {
  NONE: "None",
  COUPON: "Coupon",
  MANUAL_OVERRIDE: "Manual override",
  COUPON_AND_OVERRIDE: "Coupon + override",
};

export function isCashRegistration(
  r: Pick<
    AdminRegistration,
    "paymentTid" | "paymentSender" | "registrationSource" | "paymentMethod"
  >
): boolean {
  if (r.registrationSource === "ADMIN_MANUAL") return true;
  if (r.paymentMethod === "CASH" || r.paymentMethod === "COMPED") return true;
  const tid = (r.paymentTid ?? "").trim().toUpperCase();
  const sender = (r.paymentSender ?? "").trim().toLowerCase();
  return tid.startsWith("CASH") || sender.startsWith("cash desk");
}

export const HAIRLINE = "rgba(241,241,241,0.22)";
export const HAIRLINE_SOFT = "rgba(241,241,241,0.14)";
