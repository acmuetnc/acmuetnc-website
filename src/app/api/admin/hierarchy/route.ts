import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  HIERARCHY_CONFIG_TAG,
  getHierarchyDataUncached,
  saveHierarchyData,
} from "@/lib/hierarchy-config";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "members:manage",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  try {
    const { data, storageBackend } = await getHierarchyDataUncached();
    return NextResponse.json(
      {
        ok: true,
        data,
        storageBackend,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin] GET /api/admin/hierarchy error:", err);
    return NextResponse.json(
      { error: "Could not load chapter roster." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await verifyAdminRequest(request, {
    permission: "members:manage",
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  try {
    const body = await request.json();
    const payload = body?.data ?? body;

    if (!payload || typeof payload !== "object") {
      return NextResponse.json(
        { error: "Invalid chapter roster payload." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (
      !Array.isArray(payload.positions) ||
      payload.positions.length === 0
    ) {
      return NextResponse.json(
        { error: "At least one chapter officer is required." },
        { status: 400, headers: NO_STORE }
      );
    }

    const { data, storageBackend } = await saveHierarchyData(
      payload,
      auth.user.email
    );

    revalidateTag(HIERARCHY_CONFIG_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/hierarchy");
    revalidatePath("/contact");
    revalidatePath("/join");

    return NextResponse.json(
      {
        ok: true,
        data,
        storageBackend,
      },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin] PUT /api/admin/hierarchy error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not save chapter roster.",
      },
      { status: 500, headers: NO_STORE }
    );
  }
}
