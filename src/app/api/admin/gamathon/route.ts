import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
  resolveSponsoredEventIds,
  verifyAdminRequest,
} from "@/lib/admin-auth";
import {
  GAMATHON_CONFIG_TAG,
  getGamathonConfigUncached,
  saveGamathonConfig,
} from "@/lib/gamathon-config";

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "gamathon:read",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const { config: rawConfig, storageBackend } =
      await getGamathonConfigUncached();

    let config = rawConfig;
    if (auth.user.role === "sponsor_viewer") {
      const allowedEventIds = resolveSponsoredEventIds(
        rawConfig.tournaments,
        auth.user.sponsoredGameIds
      );
      config = {
        ...rawConfig,
        tournaments: rawConfig.tournaments.filter((t) =>
          allowedEventIds.has(t.id)
        ),
        coupons: [],
        payment: {
          qrImagePath: "",
          providerName: "",
          accountTitle: "",
          accountNumber: "",
        },
      };
    }

    return NextResponse.json(
      {
        ok: true,
        config,
        storageBackend,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[admin] GET /api/admin/gamathon error:", err);
    return NextResponse.json(
      { error: "Could not load Gamathon settings." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "gamathon:write",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const body = await request.json();
    const payload = body?.config ?? body;

    if (!payload || typeof payload !== "object") {
      return NextResponse.json(
        { error: "Invalid Gamathon configuration payload." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (
      !Array.isArray(payload.tournaments) ||
      payload.tournaments.length === 0
    ) {
      return NextResponse.json(
        { error: "At least one game bracket is required." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { config, storageBackend } = await saveGamathonConfig(
      payload,
      auth.user.email
    );

    // Expire cached Gamathon pages & sitemaps immediately so changes go live right away.
    revalidateTag(GAMATHON_CONFIG_TAG, { expire: 0 });
    revalidatePath("/gamathon", "layout");
    revalidatePath("/events");
    revalidatePath("/");

    return NextResponse.json(
      {
        ok: true,
        config,
        storageBackend,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[admin] PUT /api/admin/gamathon error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not save Gamathon settings.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
