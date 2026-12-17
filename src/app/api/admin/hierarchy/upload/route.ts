import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { slugifyPositionId } from "@/lib/hierarchy-config-types";
import {
  GAMATHON_ASSETS_BUCKET,
  getSupabaseAdmin,
} from "@/lib/supabase/admin";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export async function POST(request: Request) {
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
    const formData = await request.formData();
    const slugHint =
      slugifyPositionId(String(formData.get("slug") ?? "officer")) || "officer";
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please select a portrait image to upload." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Portrait must be PNG, JPG, or WebP." },
        { status: 400, headers: NO_STORE }
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Portrait exceeds 5 MB limit." },
        { status: 400, headers: NO_STORE }
      );
    }

    const contentType = file.type === "image/jpg" ? "image/jpeg" : file.type;
    const ext =
      contentType === "image/png"
        ? "png"
        : contentType === "image/webp"
          ? "webp"
          : "jpg";

    const stamp = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
    const filename = `member-${slugHint}-${stamp}.${ext}`;
    const storagePath = `team/${filename}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const supabase = getSupabaseAdmin();
    if (supabase) {
      const { error: uploadError } = await supabase.storage
        .from(GAMATHON_ASSETS_BUCKET)
        .upload(storagePath, buffer, {
          contentType,
          upsert: true,
          cacheControl: "3600",
        });

      if (uploadError) {
        console.error("[admin] member photo upload error:", uploadError);
        return NextResponse.json(
          { error: "Could not upload portrait to Supabase storage." },
          { status: 500, headers: NO_STORE }
        );
      }

      const { data: pub } = supabase.storage
        .from(GAMATHON_ASSETS_BUCKET)
        .getPublicUrl(storagePath);

      return NextResponse.json(
        { ok: true, url: pub.publicUrl, storageBackend: "supabase" },
        { headers: NO_STORE }
      );
    }

    const localDir = path.join(process.cwd(), "public", "uploads", "team");
    await mkdir(localDir, { recursive: true });
    await writeFile(path.join(localDir, filename), buffer);

    return NextResponse.json(
      { ok: true, url: `/uploads/team/${filename}`, storageBackend: "local" },
      { headers: NO_STORE }
    );
  } catch (err) {
    console.error("[admin] POST /api/admin/hierarchy/upload error:", err);
    return NextResponse.json(
      { error: "Could not process portrait upload." },
      { status: 500, headers: NO_STORE }
    );
  }
}
