import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { ROLE_META } from "@/lib/admin-roles";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE }
    );
  }

  const meta = ROLE_META[auth.user.role];

  return NextResponse.json(
    {
      ok: true,
      user: {
        id: auth.user.id,
        email: auth.user.email,
        role: auth.user.role,
        displayName: auth.user.displayName,
        sponsoredGameIds: auth.user.sponsoredGameIds,
        sections: meta.sections,
        defaultSection: meta.defaultSection,
        permissions: auth.user.permissions,
      },
    },
    { headers: NO_STORE }
  );
}
