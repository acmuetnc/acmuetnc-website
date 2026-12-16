"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Banknote,
  Pencil,
  Percent,
  Receipt,
  Tag,
  Trash2,
} from "lucide-react";
import {
  extractCouponCodeFromNotes,
  formatCouponLabel,
  normalizeCouponCode,
  type CouponDiscountType,
  type GamathonConfig,
  type GamathonCoupon,
} from "@/lib/gamathon-config-types";
import { formatPkr } from "@/lib/utils";
import type { AdminRegistration } from "../admin-types";
import {
  Badge,
  Btn,
  CopyText,
  EmptyState,
  ErrorNote,
  IconBtn,
  PageHeader,
  cx,
} from "../admin-ui";

interface CouponsViewProps {
  config: GamathonConfig;
  registrations: AdminRegistration[];
  accessToken: string;
  onConfigSaved: (next: GamathonConfig, backend: string) => void;
  onNotify: (tone: "ok" | "error", text: string) => void;
  onOpenCashDesk: () => void;
}

const FIELD_INPUT =
  "h-11 w-full rounded-[12px] border border-[rgba(241,241,241,0.16)] bg-[#111111] px-3.5 font-neue text-base text-[#F1F1F1] outline-none transition-colors placeholder:text-[#5f5f5f] hover:border-[rgba(241,241,241,0.3)] focus:border-[#FF6B1A] disabled:opacity-45 sm:h-10 sm:text-sm";

function Label({
  text,
  hint,
  className,
  children,
}: {
  text: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-[#D4D4D4]">{text}</span>
        {hint && <span className="truncate text-[11px] text-[#737373]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function CouponsView({
  config,
  registrations,
  accessToken,
  onConfigSaved,
  onNotify,
  onOpenCashDesk,
}: CouponsViewProps) {
  const tournaments = config.tournaments;
  const coupons = config.coupons;

  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [cCode, setCCode] = useState("");
  const [cType, setCType] = useState<CouponDiscountType>("percent");
  const [cValue, setCValue] = useState("20");
  const [cMaxUses, setCMaxUses] = useState("");
  const [cDescription, setCDescription] = useState("");
  const [cEventIds, setCEventIds] = useState<string[]>([]);
  const [savingCoupons, setSavingCoupons] = useState(false);
  const [couponFormError, setCouponFormError] = useState<string | null>(null);

  const couponUseCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of registrations) {
      if (r.paymentStatus === "PAYMENT_REJECTED") continue;
      const code = r.couponCode ?? extractCouponCodeFromNotes(r.adminNotes);
      if (code) map.set(code, (map.get(code) ?? 0) + 1);
    }
    return map;
  }, [registrations]);

  const totalRedemptions = useMemo(() => {
    let sum = 0;
    for (const v of couponUseCounts.values()) sum += v;
    return sum;
  }, [couponUseCounts]);

  const activeCount = useMemo(
    () => coupons.filter((c) => c.active).length,
    [coupons]
  );

  const persistCoupons = async (
    nextCoupons: GamathonCoupon[],
    successMsg: string
  ): Promise<boolean> => {
    setSavingCoupons(true);
    setCouponFormError(null);
    try {
      const nextConfig: GamathonConfig = {
        ...config,
        coupons: nextCoupons,
      };
      const res = await fetch("/api/admin/gamathon", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ config: nextConfig }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.config) {
        const msg = data.error || "Could not save coupon changes.";
        setCouponFormError(msg);
        onNotify("error", msg);
        return false;
      }
      onConfigSaved(data.config, data.storageBackend ?? "supabase");
      onNotify("ok", successMsg);
      return true;
    } catch {
      const msg = "Network error while saving coupons.";
      setCouponFormError(msg);
      onNotify("error", msg);
      return false;
    } finally {
      setSavingCoupons(false);
    }
  };

  const resetCouponForm = () => {
    setEditingCouponId(null);
    setCCode("");
    setCType("percent");
    setCValue("20");
    setCMaxUses("");
    setCDescription("");
    setCEventIds([]);
    setCouponFormError(null);
  };

  const startEditCoupon = (c: GamathonCoupon) => {
    setEditingCouponId(c.id);
    setCCode(c.code);
    setCType(c.discountType);
    setCValue(String(c.discountValue));
    setCMaxUses(c.maxUses !== null ? String(c.maxUses) : "");
    setCDescription(c.description);
    setCEventIds(c.applicableEventIds);
    setCouponFormError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveCoupon = async (e: FormEvent) => {
    e.preventDefault();
    const code = normalizeCouponCode(cCode);
    if (code.length < 2) {
      setCouponFormError("Code must be at least 2 letters or digits (e.g. EARLY20).");
      return;
    }

    const numericValue = Math.round(Number(cValue));
    if (!Number.isFinite(numericValue) || numericValue < 1) {
      setCouponFormError("Enter a discount value greater than 0.");
      return;
    }
    if (cType === "percent" && numericValue > 100) {
      setCouponFormError("Percentage discount cannot exceed 100%.");
      return;
    }

    let parsedMax: number | null = null;
    if (cMaxUses.trim() !== "") {
      const m = Math.round(Number(cMaxUses));
      if (!Number.isFinite(m) || m < 1) {
        setCouponFormError("Max uses must be at least 1, or leave blank for unlimited.");
        return;
      }
      parsedMax = m;
    }

    const duplicate = coupons.some(
      (existing) => existing.code === code && existing.id !== editingCouponId
    );
    if (duplicate) {
      setCouponFormError(`Coupon "${code}" already exists.`);
      return;
    }

    const existingObj = editingCouponId
      ? coupons.find((c) => c.id === editingCouponId)
      : null;

    const entry: GamathonCoupon = {
      id: existingObj?.id ?? `coupon-${code.toLowerCase()}-${Date.now().toString(36)}`,
      code,
      discountType: cType,
      discountValue: numericValue,
      applicableEventIds: cEventIds,
      maxUses: parsedMax,
      description: cDescription.trim(),
      active: existingObj ? existingObj.active : true,
      createdAt: existingObj?.createdAt ?? new Date().toISOString(),
    };

    const nextCoupons = existingObj
      ? coupons.map((c) => (c.id === existingObj.id ? entry : c))
      : [entry, ...coupons];

    const ok = await persistCoupons(
      nextCoupons,
      existingObj ? `Coupon ${code} updated.` : `Coupon ${code} created.`
    );
    if (ok) resetCouponForm();
  };

  const handleToggleCoupon = async (coupon: GamathonCoupon) => {
    const nextCoupons = coupons.map((c) =>
      c.id === coupon.id ? { ...c, active: !c.active } : c
    );
    await persistCoupons(
      nextCoupons,
      `${coupon.code} ${coupon.active ? "paused" : "activated"}.`
    );
  };

  const handleDeleteCoupon = async (coupon: GamathonCoupon) => {
    if (
      !window.confirm(
        `Delete coupon "${coupon.code}"? Past registrations keep their discount.`
      )
    ) {
      return;
    }
    const nextCoupons = coupons.filter((c) => c.id !== coupon.id);
    const ok = await persistCoupons(nextCoupons, `Coupon ${coupon.code} deleted.`);
    if (ok && editingCouponId === coupon.id) resetCouponForm();
  };

  const sampleBaseFee =
    tournaments.find((t) => t.feePkr > 0)?.feePkr ?? 500;
  const sampleVal = Math.max(0, Math.round(Number(cValue) || 0));
  const sampleDiscount =
    cType === "percent"
      ? Math.min(
          sampleBaseFee,
          Math.round((sampleBaseFee * Math.min(100, sampleVal)) / 100)
        )
      : Math.min(sampleBaseFee, sampleVal);
  const sampleFinal = Math.max(0, sampleBaseFee - sampleDiscount);

  return (
    <div className="pb-28 lg:pb-16">
      <PageHeader
        title="Coupons"
        meta={
          <span className="tabular-data">
            {activeCount} active · {coupons.length} total · {totalRedemptions}{" "}
            {totalRedemptions === 1 ? "redemption" : "redemptions"}
          </span>
        }
        actions={
          <Btn
            size="sm"
            icon={<Banknote className="h-3.5 w-3.5" />}
            onClick={onOpenCashDesk}
          >
            Cash desk
          </Btn>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:items-start">
        {/* Create / Edit Coupon Form */}
        <form
          onSubmit={(e) => void handleSaveCoupon(e)}
          className="space-y-4 rounded-[18px] border border-white/12 bg-[#161616] p-4 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-founders text-[26px] font-semibold uppercase leading-none text-[#F1F1F1]">
              {editingCouponId ? "Edit coupon" : "Create coupon"}
            </h2>
            {editingCouponId && (
              <button
                type="button"
                onClick={resetCouponForm}
                className="cursor-pointer text-xs text-[#8a8a8a] hover:text-white"
              >
                Cancel edit
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[#8a8a8a]">
            Active coupons work on both the online Gamathon registration page and the Cash Desk.
          </p>

          <Label text="Coupon code" hint="Letters, numbers, - or _">
            <input
              type="text"
              required
              value={cCode}
              onChange={(e) => setCCode(normalizeCouponCode(e.target.value))}
              placeholder="EARLY20"
              className={cx(FIELD_INPUT, "font-mono uppercase tracking-wider")}
            />
          </Label>

          {/* Discount type: Percentage vs Flat PKR */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#D4D4D4]">
              Discount type
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCType("percent");
                  if (Number(cValue) > 100) setCValue("20");
                }}
                className={cx(
                  "flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[12px] border text-xs font-medium transition-colors",
                  cType === "percent"
                    ? "border-[#FF6B1A] bg-[#FF6B1A]/15 text-[#F1F1F1]"
                    : "border-white/15 bg-[#111111] text-[#8a8a8a] hover:border-white/30"
                )}
              >
                <Percent className="h-3.5 w-3.5 text-[#FF6B1A]" aria-hidden="true" />
                Percentage (%)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCType("flat");
                  if (Number(cValue) <= 50) setCValue("100");
                }}
                className={cx(
                  "flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[12px] border text-xs font-medium transition-colors",
                  cType === "flat"
                    ? "border-[#FF6B1A] bg-[#FF6B1A]/15 text-[#F1F1F1]"
                    : "border-white/15 bg-[#111111] text-[#8a8a8a] hover:border-white/30"
                )}
              >
                <Banknote className="h-3.5 w-3.5 text-[#34d399]" aria-hidden="true" />
                Flat amount (PKR)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Label
              text={cType === "percent" ? "Percent off (%)" : "Amount off (PKR)"}
              hint={cType === "percent" ? "1–100" : "PKR"}
            >
              <input
                type="number"
                required
                min={1}
                max={cType === "percent" ? 100 : 100000}
                value={cValue}
                onChange={(e) => setCValue(e.target.value)}
                className={FIELD_INPUT}
              />
            </Label>

            <Label text="Max uses" hint="Blank = unlimited">
              <input
                type="number"
                min={1}
                max={10000}
                value={cMaxUses}
                onChange={(e) => setCMaxUses(e.target.value)}
                placeholder="Unlimited"
                className={FIELD_INPUT}
              />
            </Label>
          </div>

          <div className="flex items-center justify-between rounded-[12px] border border-white/10 bg-[#111111] px-3.5 py-2.5 text-xs">
            <span className="text-[#8a8a8a]">
              Preview on {formatPkr(sampleBaseFee)}
            </span>
            <span className="font-mono font-semibold text-[#34d399] tabular-data">
              {formatPkr(sampleFinal)} (−{formatPkr(sampleDiscount)})
            </span>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#D4D4D4]">Valid for</span>
              <span className="text-[11px] text-[#737373]">
                {cEventIds.length === 0 ? "All games" : `${cEventIds.length} selected`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCEventIds([])}
                className={cx(
                  "h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors",
                  cEventIds.length === 0
                    ? "border-[#FF6B1A] bg-[#FF6B1A] text-[#111111]"
                    : "border-white/15 bg-[#111111] text-[#A3A3A3] hover:border-white/35"
                )}
              >
                All games
              </button>
              {tournaments.map((ev) => {
                const picked = cEventIds.includes(ev.id);
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() =>
                      setCEventIds((prev) =>
                        prev.includes(ev.id)
                          ? prev.filter((id) => id !== ev.id)
                          : [...prev, ev.id]
                      )
                    }
                    className={cx(
                      "h-8 cursor-pointer rounded-full border px-3 text-xs font-medium transition-colors",
                      picked
                        ? "border-white bg-white text-[#111111]"
                        : "border-white/15 bg-[#111111] text-[#A3A3A3] hover:border-white/35"
                    )}
                  >
                    {ev.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <Label text="Note / label" hint="Optional">
            <input
              type="text"
              value={cDescription}
              onChange={(e) => setCDescription(e.target.value)}
              placeholder="e.g. Early bird promo or ACM members"
              className={FIELD_INPUT}
            />
          </Label>

          {couponFormError && <ErrorNote>{couponFormError}</ErrorNote>}

          <Btn
            type="submit"
            tone="primary"
            busy={savingCoupons}
            icon={<Tag className="h-4 w-4" />}
            className="w-full"
          >
            {editingCouponId ? "Save coupon changes" : "Create coupon"}
          </Btn>
        </form>

        {/* Saved Coupons List */}
        <div className="overflow-hidden rounded-[18px] border border-white/12 bg-[#161616]">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-4 sm:px-5">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-[#FF6B1A]" aria-hidden="true" />
              <h2 className="font-founders text-[24px] font-semibold uppercase leading-none text-[#F1F1F1]">
                Saved Coupons
              </h2>
            </div>
            <span className="font-mono text-xs text-[#737373] tabular-data">
              {coupons.length} total
            </span>
          </div>

          {coupons.length === 0 ? (
            <EmptyState
              title="No coupons yet"
              body="Create a percentage or flat PKR coupon on the left to offer discounts online and at the cash desk."
            />
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {coupons.map((c) => {
                const used = couponUseCounts.get(normalizeCouponCode(c.code)) ?? 0;
                const scopeNames =
                  c.applicableEventIds.length === 0
                    ? "All Gamathon games"
                    : c.applicableEventIds
                        .map(
                          (id) =>
                            tournaments.find((t) => t.id === id)?.shortName ?? id
                        )
                        .join(", ");
                return (
                  <div
                    key={c.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CopyText
                          value={c.code}
                          label="coupon code"
                          className="font-mono text-sm font-bold text-[#F1F1F1]"
                        />
                        <Badge color={c.discountType === "percent" ? "#FF6B1A" : "#34d399"}>
                          {formatCouponLabel(c)}
                        </Badge>
                        <Badge color={c.active ? "#34d399" : "#787878"}>
                          {c.active ? "Active" : "Paused"}
                        </Badge>
                      </div>

                      <p className="mt-1 text-xs text-[#A3A3A3]">
                        {scopeNames}
                        {c.description ? ` · ${c.description}` : ""}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#737373] tabular-data">
                        Used {used}
                        {c.maxUses !== null ? ` / ${c.maxUses}` : " times"}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={c.active}
                        aria-label={c.active ? `Pause ${c.code}` : `Activate ${c.code}`}
                        disabled={savingCoupons}
                        onClick={() => void handleToggleCoupon(c)}
                        className="relative h-6 w-10 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 disabled:opacity-45"
                        style={{
                          backgroundColor: c.active ? "#34d399" : "transparent",
                          borderColor: c.active ? "#34d399" : "rgba(241,241,241,0.3)",
                        }}
                      >
                        <span
                          className={cx(
                            "absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full transition-all duration-200",
                            c.active ? "left-[19px] bg-[#111111]" : "left-[3px] bg-[#A3A3A3]"
                          )}
                        />
                      </button>
                      <IconBtn
                        label={`Edit ${c.code}`}
                        onClick={() => startEditCoupon(c)}
                        disabled={savingCoupons}
                        className="h-8 w-8"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconBtn>
                      <IconBtn
                        label={`Delete ${c.code}`}
                        tone="danger"
                        onClick={() => void handleDeleteCoupon(c)}
                        disabled={savingCoupons}
                        className="h-8 w-8"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </IconBtn>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
