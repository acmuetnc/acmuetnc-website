import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { getProofSignedUrl } from "@/lib/registration-store";

export async function GET(
  request: Request,
  context: { params: Promise<{ passCode: string }> }
) {
  const auth = await verifyAdminRequest(request, {
    permission: "registrations:proof",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { passCode } = await context.params;
  const cleaned = decodeURIComponent(passCode ?? "").trim().toUpperCase();
  if (!cleaned) {
    return NextResponse.json(
      { error: "Missing pass code." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const signedUrl = await getProofSignedUrl(cleaned);
  if (!signedUrl) {
    return NextResponse.json(
      { error: "No payment proof screenshot is stored for this registration." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { ok: true, signedUrl },
    { headers: { "Cache-Control": "no-store" } }
  );
}
