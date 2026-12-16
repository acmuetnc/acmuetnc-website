import { NextResponse, type NextRequest } from "next/server";
import { findRegisterableEventById } from "@/lib/gamathon-config";
import {
  evaluateGamathonCoupon,
  normalizeCouponCode,
} from "@/lib/gamathon-config-types";
import { countCouponUses } from "@/lib/registration-store";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * GET /api/gamathon/coupons?code=EARLY20&eventId=gamathon-tekken-7&trackId=...
 *
 * Public coupon preview & validation endpoint. Evaluates only the exact code
 * supplied and never exposes other configured coupon codes.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const rawCode = params.get("code") ?? "";
  const eventId = (params.get("eventId") ?? "").trim();
  const trackId = (params.get("trackId") ?? "").trim() || null;

  if (!eventId) {
    return NextResponse.json(
      { ok: false, valid: false, error: "Select a game first." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { event, config } = await findRegisterableEventById(eventId);
  if (!event) {
    return NextResponse.json(
      { ok: false, valid: false, error: "Selected game was not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  if (event.feeIsTbd) {
    return NextResponse.json(
      { ok: false, valid: false, error: "Fee is TBD for this game." },
      { status: 400, headers: NO_STORE }
    );
  }

  const selectedTrack = event.tracks?.find((t) => t.id === trackId) ?? null;
  const baseFeePkr = selectedTrack ? selectedTrack.feePkr : event.feePkr;
  const normalized = normalizeCouponCode(rawCode);
  const usedCount = normalized ? await countCouponUses(normalized) : 0;

  const result = evaluateGamathonCoupon({
    coupons: config.coupons,
    rawCode,
    eventId: event.id,
    baseFeePkr,
    usedCount,
  });

  if (!result.valid || !result.coupon) {
    return NextResponse.json(
      {
        ok: true,
        valid: false,
        baseFeePkr: result.baseFeePkr,
        discountPkr: 0,
        finalFeePkr: result.baseFeePkr,
        error: result.error || "Invalid coupon code.",
      },
      { status: 200, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      valid: true,
      coupon: {
        code: result.coupon.code,
        discountType: result.coupon.discountType,
        discountValue: result.coupon.discountValue,
        description: result.coupon.description,
      },
      baseFeePkr: result.baseFeePkr,
      discountPkr: result.discountPkr,
      finalFeePkr: result.finalFeePkr,
      error: null,
    },
    { status: 200, headers: NO_STORE }
  );
}
