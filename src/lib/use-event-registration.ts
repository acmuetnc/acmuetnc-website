import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import { UET_NEW_CAMPUS_LABEL } from "@/data/contact";
import type { ChapterEvent, PaymentTreasuryConfig } from "@/data/events";
import {
  emptyPaymentConfig,
  type CouponDiscountType,
} from "@/lib/gamathon-config-types";
import type { PaymentStatus } from "@/lib/supabase/types";

export interface AppliedCouponPreview {
  code: string;
  discountType: CouponDiscountType;
  discountValue: number;
  description: string;
  baseFeePkr: number;
  discountPkr: number;
  finalFeePkr: number;
}

export interface IssuedPass {
  passCode: string;
  submittedAt: string;
  eventId: string;
  eventName: string;
  trackLabel: string | null;
  feePkr: number;
  paymentStatus: PaymentStatus;
  fullName: string;
  university: string;
  teamName: string | null;
  gameTag: string | null;
  paymentTid: string | null;
  hasProofUpload: boolean;
}

const ALLOWED_PROOF_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;

/**
 * State, validation and submission for an event registration form.
 * Posts the same multipart payload to /api/registrations that
 * <EventRegistrationForm /> does, so any presentation can sit on top of it.
 */
export function useEventRegistration(
  event: ChapterEvent,
  onSuccess?: (pass: IssuedPass) => void,
  payment: PaymentTreasuryConfig = emptyPaymentConfig()
) {
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    event.tracks?.[0]?.id ?? ""
  );
  const isUetNewCampusOnly = !event.interUniversity;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [university, setUniversity] = useState(
    isUetNewCampusOnly ? UET_NEW_CAMPUS_LABEL : ""
  );
  const [rollNumber, setRollNumber] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teammates, setTeammates] = useState<string[]>(() =>
    Array.from({ length: Math.max(0, event.maxTeamSize - 1) }, () => "")
  );
  const [gameTag, setGameTag] = useState("");
  const [paymentTid, setPaymentTid] = useState("");
  const [paymentSender, setPaymentSender] = useState("");
  const [campusEligibilityConfirmed, setCampusEligibilityConfirmed] =
    useState(false);

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [copiedNumber, setCopiedNumber] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] =
    useState<AppliedCouponPreview | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [issuedPass, setIssuedPass] = useState<IssuedPass | null>(null);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    };
  }, [proofPreviewUrl]);

  const activeTrack =
    event.tracks?.find((t) => t.id === selectedTrackId) ?? null;
  const baseFeePkr = activeTrack ? activeTrack.feePkr : event.feePkr;
  const isTbd = Boolean(event.feeIsTbd);
  const couponMatchesBase =
    appliedCoupon !== null && appliedCoupon.baseFeePkr === baseFeePkr;
  const activeCoupon = couponMatchesBase ? appliedCoupon : null;
  const discountPkr = activeCoupon ? activeCoupon.discountPkr : 0;
  const effectiveFeePkr = activeCoupon ? activeCoupon.finalFeePkr : baseFeePkr;
  const isFree = !isTbd && effectiveFeePkr <= 0;
  const requiresPayment = !isTbd && effectiveFeePkr > 0;

  const applyCoupon = async (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).trim();
    if (!code) {
      setCouponError("Enter a coupon code.");
      return;
    }
    setCouponBusy(true);
    setCouponError(null);
    try {
      const qs = new URLSearchParams({
        code,
        eventId: event.id,
        ...(activeTrack ? { trackId: activeTrack.id } : {}),
      });
      const res = await fetch(`/api/gamathon/coupons?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.valid || !data.coupon) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Invalid coupon code.");
        return;
      }
      setAppliedCoupon({
        code: data.coupon.code,
        discountType: data.coupon.discountType,
        discountValue: data.coupon.discountValue,
        description: data.coupon.description ?? "",
        baseFeePkr: data.baseFeePkr,
        discountPkr: data.discountPkr,
        finalFeePkr: data.finalFeePkr,
      });
      setCouponInput(data.coupon.code);
    } catch {
      setCouponError("Could not validate coupon right now. Try again.");
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError(null);
  };

  const setTeammate = (index: number, value: string) => {
    setTeammates((prev) => prev.map((m, i) => (i === index ? value : m)));
  };

  const handleFileSelect = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
      setProofFile(null);
      setProofPreviewUrl(null);
      return;
    }

    if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
      setErrorMsg("Please upload a PNG, JPG, or WebP payment screenshot.");
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      setErrorMsg(
        "Screenshot file is larger than 5 MB. Please upload a smaller image."
      );
      return;
    }

    if (proofPreviewUrl) URL.revokeObjectURL(proofPreviewUrl);
    setProofFile(file);
    setProofPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileSelect(e.dataTransfer.files?.[0] ?? null);
  };

  const copyPaymentNumber = async () => {
    if (!payment.accountNumber) return;
    try {
      await navigator.clipboard.writeText(payment.accountNumber);
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 2000);
    } catch {
      // Clipboard can be unavailable in restricted contexts; ignore quietly.
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isUetNewCampusOnly && rollNumber.trim().length < 3) {
      setErrorMsg(
        "Please enter your UET New Campus registration / roll number (e.g. 2024-CS-412)."
      );
      return;
    }

    if (isUetNewCampusOnly && !campusEligibilityConfirmed) {
      setErrorMsg(
        `Please confirm that ${event.teamMode === "solo" ? "you are an active student" : "you and your squad are active students"} of ${UET_NEW_CAMPUS_LABEL}.`
      );
      return;
    }

    const isGameTagRequired = Boolean(
      event.requiresGameTag && !event.gameTagOptional
    );
    const numericUidOnly = Boolean(
      event.requiresGameTag && event.gameTagNumericOnly
    );
    const tagLabel = event.gameTagLabel || "In-Game ID";

    if (isGameTagRequired && !gameTag.trim()) {
      setErrorMsg(`Please enter your ${tagLabel}.`);
      return;
    }

    if (event.teamMode === "squad" && teamName.trim().length < 2) {
      setErrorMsg(`Please enter a squad or team name for ${event.shortName}.`);
      return;
    }

    const requiredTeammates = Math.max(0, event.minTeamSize - 1);
    const filledTeammates = teammates.map((t) => t.trim()).filter(Boolean);
    if (event.teamMode !== "solo" && filledTeammates.length < requiredTeammates) {
      setErrorMsg(
        numericUidOnly
          ? `${event.shortName} requires at least ${event.minTeamSize} players. Please enter ${requiredTeammates} teammate ${tagLabel}${requiredTeammates === 1 ? "" : "s"} (P2${requiredTeammates > 1 ? `–P${event.minTeamSize}` : ""}).`
          : `${event.shortName} requires at least ${event.minTeamSize} players. Please fill in ${requiredTeammates} teammate${requiredTeammates === 1 ? "" : "s"}.`
      );
      return;
    }

    if (numericUidOnly) {
      const captainUid = gameTag.trim();
      if (!/^\d{8,12}$/.test(captainUid)) {
        setErrorMsg(
          `Please enter a numeric ${tagLabel} only (8–12 digits, no in-game name).`
        );
        return;
      }
      if (filledTeammates.some((t) => !/^\d{8,12}$/.test(t))) {
        setErrorMsg(
          `Enter numeric ${tagLabel}s only for teammates (8–12 digits, no names).`
        );
        return;
      }
      const allUids = [captainUid, ...filledTeammates];
      if (new Set(allUids).size !== allUids.length) {
        setErrorMsg(
          `Each player in your team must have a unique ${tagLabel}.`
        );
        return;
      }
    }

    if (requiresPayment && !proofFile) {
      setErrorMsg(
        `Please upload your ${payment.providerName || "payment"} confirmation screenshot before submitting.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.set("eventId", event.id);
      if (activeTrack) payload.set("trackId", activeTrack.id);
      payload.set("fullName", fullName.trim());
      payload.set("email", email.trim());
      payload.set("phone", phone.trim());
      payload.set(
        "university",
        isUetNewCampusOnly ? UET_NEW_CAMPUS_LABEL : university.trim()
      );
      payload.set("rollNumber", rollNumber.trim());
      if (isUetNewCampusOnly) {
        payload.set("campusEligibilityConfirmed", "true");
      }
      if (event.teamMode !== "solo") {
        payload.set("teamName", teamName.trim());
        payload.set(
          "teammates",
          teammates
            .map((t) => t.trim())
            .filter(Boolean)
            .join(", ")
        );
      }
      if (event.requiresGameTag && gameTag.trim()) {
        payload.set("gameTag", gameTag.trim());
      }
      if (activeCoupon) {
        payload.set("couponCode", activeCoupon.code);
      }
      if (requiresPayment) {
        payload.set("paymentTid", paymentTid.trim());
        payload.set("paymentSender", paymentSender.trim());
        if (proofFile) {
          payload.set("paymentProof", proofFile);
        }
      }

      const res = await fetch("/api/registrations", {
        method: "POST",
        body: payload,
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error || "Registration failed. Please check all fields."
        );
        return;
      }

      setIssuedPass(data.pass);
      onSuccess?.(data.pass);
    } catch {
      setErrorMsg(
        "Network error while submitting your registration. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setIssuedPass(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setUniversity(isUetNewCampusOnly ? UET_NEW_CAMPUS_LABEL : "");
    setRollNumber("");
    setTeamName("");
    setGameTag("");
    setPaymentTid("");
    setPaymentSender("");
    setCouponInput("");
    setAppliedCoupon(null);
    setCouponError(null);
    setCampusEligibilityConfirmed(false);
    setTeammates(
      Array.from({ length: Math.max(0, event.maxTeamSize - 1) }, () => "")
    );
    handleFileSelect(null);
  };

  return {
    uid,
    fileInputRef,
    // fields
    selectedTrackId,
    setSelectedTrackId,
    fullName,
    setFullName,
    email,
    setEmail,
    phone,
    setPhone,
    university,
    setUniversity,
    rollNumber,
    setRollNumber,
    teamName,
    setTeamName,
    teammates,
    setTeammate,
    gameTag,
    setGameTag,
    paymentTid,
    setPaymentTid,
    paymentSender,
    setPaymentSender,
    // payment proof
    proofFile,
    proofPreviewUrl,
    isDragging,
    setIsDragging,
    handleFileSelect,
    handleDrop,
    copiedNumber,
    copyPaymentNumber,
    // UET New Campus eligibility
    isUetNewCampusOnly,
    campusEligibilityConfirmed,
    setCampusEligibilityConfirmed,
    // coupon
    couponInput,
    setCouponInput,
    appliedCoupon: activeCoupon,
    couponBusy,
    couponError,
    applyCoupon,
    removeCoupon,
    // derived pricing
    activeTrack,
    baseFeePkr,
    discountPkr,
    effectiveFeePkr,
    isTbd,
    isFree,
    requiresPayment,
    // submission
    submitting,
    errorMsg,
    issuedPass,
    handleSubmit,
    resetForAnother,
  };
}
