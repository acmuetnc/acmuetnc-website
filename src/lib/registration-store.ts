import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  extractCouponCodeFromNotes,
  normalizeCouponCode,
} from "@/lib/gamathon-config-types";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type {
  DiscountType,
  PaymentMethod,
  PaymentStatus,
  RegistrationSource,
} from "@/lib/supabase/types";

export const LOCAL_DATA_DIR = path.join(process.cwd(), ".data", "registrations");
export const LOCAL_PROOFS_DIR = path.join(LOCAL_DATA_DIR, "proofs");
const LOCAL_INDEX_FILE = path.join(LOCAL_DATA_DIR, "records.json");

/** Shape of a registration saved in the local-filesystem fallback store. */
export interface StoredRegistrationRecord {
  passCode: string;
  submittedAt: string;
  eventId: string;
  eventName: string;
  category: string;
  trackId: string | null;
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
  proofFilePath: string | null;
  createdBy?: string | null;
  verifiedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
}

/** Backend-agnostic view of a registration, used by the review & status flows. */
export interface RegistrationView {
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

export async function readLocalRecords(): Promise<StoredRegistrationRecord[]> {
  try {
    const raw = await readFile(LOCAL_INDEX_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function writeLocalRecords(
  records: StoredRegistrationRecord[]
): Promise<void> {
  await mkdir(LOCAL_DATA_DIR, { recursive: true });
  await writeFile(LOCAL_INDEX_FILE, JSON.stringify(records, null, 2), "utf8");
}

export async function findRegistration(
  passCode: string
): Promise<RegistrationView | null> {
  const normalized = passCode.trim().toUpperCase();
  if (!normalized) return null;

  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("event_registrations")
      .select("*")
      .eq("pass_code", normalized)
      .maybeSingle();

    if (error) {
      console.error("[registration-store] Supabase lookup failed:", error);
      return null;
    }
    if (!data) return null;

    return {
      passCode: data.pass_code,
      submittedAt: data.submitted_at,
      eventId: data.event_id,
      eventName: data.event_name,
      category: data.category,
      trackLabel: data.track_label,
      feePkr: data.fee_pkr,
      originalFeePkr: data.original_fee_pkr,
      discountPkr: data.discount_pkr,
      discountType: data.discount_type,
      couponCode: data.coupon_code,
      registrationSource: data.registration_source,
      paymentMethod: data.payment_method,
      paymentStatus: data.payment_status,
      fullName: data.full_name,
      email: data.email,
      phone: data.phone,
      university: data.university,
      rollNumber: data.roll_number,
      teamName: data.team_name,
      teammates: data.teammates ?? [],
      gameTag: data.game_tag,
      paymentTid: data.jazzcash_tid,
      paymentSender: data.jazzcash_sender,
      hasProof: Boolean(data.proof_storage_bucket && data.proof_storage_path),
      createdBy: data.created_by,
      verifiedBy: data.verified_by,
      verifiedAt: data.verified_at,
      adminNotes: data.admin_notes,
    };
  }

  const record = (await readLocalRecords()).find(
    (r) => r.passCode.toUpperCase() === normalized
  );
  if (!record) return null;

  return {
    passCode: record.passCode,
    submittedAt: record.submittedAt,
    eventId: record.eventId,
    eventName: record.eventName,
    category: record.category,
    trackLabel: record.trackLabel,
    feePkr: record.feePkr,
    originalFeePkr: record.originalFeePkr ?? record.feePkr,
    discountPkr: record.discountPkr ?? 0,
    discountType: record.discountType ?? "NONE",
    couponCode: record.couponCode ?? extractCouponCodeFromNotes(record.reviewNote),
    registrationSource: record.registrationSource ?? "ONLINE",
    paymentMethod: record.paymentMethod ?? (record.feePkr > 0 ? "ONLINE_TRANSFER" : "FREE"),
    paymentStatus: record.paymentStatus,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    university: record.university,
    rollNumber: record.rollNumber,
    teamName: record.teamName,
    teammates: record.teammates,
    gameTag: record.gameTag,
    paymentTid: record.paymentTid,
    paymentSender: record.paymentSender,
    hasProof: Boolean(record.proofFilePath),
    createdBy: record.createdBy ?? null,
    verifiedBy: record.verifiedBy ?? null,
    verifiedAt: record.reviewedAt ?? null,
    adminNotes: record.reviewNote ?? null,
  };
}

/** Lists all registrations newest-first for the /admin dashboard. */
export async function listAllRegistrations(): Promise<{
  registrations: RegistrationView[];
  storageBackend: "supabase" | "local";
}> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data, error } = await supabase
      .from("event_registrations")
      .select("*")
      .order("submitted_at", { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    const registrations: RegistrationView[] = (data ?? []).map((row) => ({
      passCode: row.pass_code,
      submittedAt: row.submitted_at,
      eventId: row.event_id,
      eventName: row.event_name,
      category: row.category,
      trackLabel: row.track_label,
      feePkr: row.fee_pkr,
      originalFeePkr: row.original_fee_pkr,
      discountPkr: row.discount_pkr,
      discountType: row.discount_type,
      couponCode: row.coupon_code,
      registrationSource: row.registration_source,
      paymentMethod: row.payment_method,
      paymentStatus: row.payment_status,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      university: row.university,
      rollNumber: row.roll_number,
      teamName: row.team_name,
      teammates: row.teammates ?? [],
      gameTag: row.game_tag,
      paymentTid: row.jazzcash_tid,
      paymentSender: row.jazzcash_sender,
      hasProof: Boolean(row.proof_storage_bucket && row.proof_storage_path),
      createdBy: row.created_by,
      verifiedBy: row.verified_by,
      verifiedAt: row.verified_at,
      adminNotes: row.admin_notes,
    }));

    return { registrations, storageBackend: "supabase" };
  }

  const records = await readLocalRecords();
  const registrations: RegistrationView[] = records.map((record) => ({
    passCode: record.passCode,
    submittedAt: record.submittedAt,
    eventId: record.eventId,
    eventName: record.eventName,
    category: record.category,
    trackLabel: record.trackLabel,
    feePkr: record.feePkr,
    originalFeePkr: record.originalFeePkr ?? record.feePkr,
    discountPkr: record.discountPkr ?? 0,
    discountType: record.discountType ?? "NONE",
    couponCode: record.couponCode ?? extractCouponCodeFromNotes(record.reviewNote),
    registrationSource: record.registrationSource ?? "ONLINE",
    paymentMethod: record.paymentMethod ?? (record.feePkr > 0 ? "ONLINE_TRANSFER" : "FREE"),
    paymentStatus: record.paymentStatus,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    university: record.university,
    rollNumber: record.rollNumber,
    teamName: record.teamName,
    teammates: record.teammates,
    gameTag: record.gameTag,
    paymentTid: record.paymentTid,
    paymentSender: record.paymentSender,
    hasProof: Boolean(record.proofFilePath),
    createdBy: record.createdBy ?? null,
    verifiedBy: record.verifiedBy ?? null,
    verifiedAt: record.reviewedAt ?? null,
    adminNotes: record.reviewNote ?? null,
  }));

  return { registrations, storageBackend: "local" };
}

/** Short-lived link to the (private) payment screenshot, Supabase backend only. */
export async function getProofSignedUrl(
  passCode: string
): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  const { data } = await supabase
    .from("event_registrations")
    .select("proof_storage_bucket, proof_storage_path")
    .eq("pass_code", passCode)
    .maybeSingle();

  if (!data?.proof_storage_bucket || !data.proof_storage_path) return null;

  const { data: signed } = await supabase.storage
    .from(data.proof_storage_bucket)
    .createSignedUrl(data.proof_storage_path, 60 * 10);

  return signed?.signedUrl ?? null;
}

export type ReviewDecision = "verify" | "decline";

/**
 * Moves a registration to verified / rejected.
 * By default the update is conditional on "pending" so two managers clicking
 * email links at the same time cannot both succeed. Admin dashboard calls can
 * pass `allowStatusChange: true` to re-verify/re-decline a registration.
 */
export async function applyReviewDecision(
  passCode: string,
  decision: ReviewDecision,
  note: string | null,
  opts?: { verifiedBy?: string; allowStatusChange?: boolean }
): Promise<"updated" | "already-reviewed" | "not-found" | "error"> {
  const normalized = passCode.trim().toUpperCase();
  const nextStatus: PaymentStatus =
    decision === "verify" ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED";
  const reviewedAt = new Date().toISOString();
  const verifiedBy = opts?.verifiedBy ?? "manager-email-link";
  const allowStatusChange = Boolean(opts?.allowStatusChange);
  const supabase = getSupabaseAdmin();

  if (supabase) {
    let query = supabase
      .from("event_registrations")
      .update({
        payment_status: nextStatus,
        verified_by: verifiedBy,
        verified_at: reviewedAt,
        admin_notes: note,
      })
      .eq("pass_code", normalized);

    if (allowStatusChange) {
      query = query.neq("payment_status", nextStatus);
    } else {
      query = query.eq("payment_status", "PROOF_SUBMITTED_PENDING_VERIFY");
    }

    const { data, error } = await query.select("pass_code");

    if (error) {
      console.error("[registration-store] Supabase review update failed:", error);
      return "error";
    }
    if (data && data.length > 0) return "updated";

    const existing = await findRegistration(normalized);
    return existing ? "already-reviewed" : "not-found";
  }

  const records = await readLocalRecords();
  const index = records.findIndex(
    (r) => r.passCode.toUpperCase() === normalized
  );
  if (index === -1) return "not-found";
  if (allowStatusChange) {
    if (records[index].paymentStatus === nextStatus) return "already-reviewed";
  } else if (records[index].paymentStatus !== "PROOF_SUBMITTED_PENDING_VERIFY") {
    return "already-reviewed";
  }

  records[index] = {
    ...records[index],
    paymentStatus: nextStatus,
    reviewedAt,
    reviewNote: note,
  };
  await writeLocalRecords(records);
  return "updated";
}

/** Counts active (non-rejected) registrations that redeemed a given coupon code. */
export async function countCouponUses(rawCode: string): Promise<number> {
  const code = normalizeCouponCode(rawCode);
  if (!code) return 0;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { count, error } = await supabase
      .from("event_registrations")
      .select("id", { count: "exact", head: true })
      .neq("payment_status", "PAYMENT_REJECTED")
      .eq("coupon_code", code);

    if (error) {
      console.error("[registration-store] countCouponUses error:", error);
      return 0;
    }

    return count ?? 0;
  }

  const records = await readLocalRecords();
  let count = 0;
  for (const r of records) {
    if (r.paymentStatus === "PAYMENT_REJECTED") continue;
    const usedCode = r.couponCode ?? extractCouponCodeFromNotes(r.reviewNote);
    if (usedCode === code) {
      count += 1;
    }
  }
  return count;
}
