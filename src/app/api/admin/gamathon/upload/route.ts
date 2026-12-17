import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  GAMATHON_ASSETS_BUCKET,
  getSupabaseAdmin,
} from "@/lib/supabase/admin";
import { slugifyGameSlug } from "@/lib/gamathon-config-types";

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

export async function POST(request: Request) {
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
    const formData = await request.formData();
    const kind = String(formData.get("kind") ?? "").trim();
    const slugHint = slugifyGameSlug(String(formData.get("slug") ?? "game")) || "game";
    const file = formData.get("file");

    if (kind !== "rulebook" && kind !== "cover" && kind !== "payment-qr" && kind !== "sponsor-logo") {
      return NextResponse.json(
        { error: "Upload kind must be 'rulebook', 'cover', 'sponsor-logo', or 'payment-qr'." },
        { status: 400 }
      );
    }

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Please select a file to upload." },
        { status: 400 }
      );
    }

    let ext = "";
    let contentType = file.type;

    if (kind === "rulebook") {
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        return NextResponse.json(
          { error: "Rule book upload must be a PDF file." },
          { status: 400 }
        );
      }
      if (file.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { error: "Rule book PDF exceeds 15 MB limit." },
          { status: 400 }
        );
      }
      ext = "pdf";
      contentType = "application/pdf";
    } else {
      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        return NextResponse.json(
          { error: "Image must be PNG, JPG, or WebP." },
          { status: 400 }
        );
      }
      if (file.size > MAX_IMAGE_BYTES) {
        return NextResponse.json(
          { error: "Image exceeds 5 MB limit." },
          { status: 400 }
        );
      }
      contentType = file.type === "image/jpg" ? "image/jpeg" : file.type;
      ext =
        contentType === "image/png"
          ? "png"
          : contentType === "image/webp"
            ? "webp"
            : "jpg";
    }

    const stamp = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
    const folder =
      kind === "rulebook"
        ? "rulebooks"
        : kind === "payment-qr"
          ? "payments"
          : kind === "sponsor-logo"
            ? "sponsors"
            : "covers";
    const filename =
      kind === "payment-qr"
        ? `payment-qr-${stamp}.${ext}`
        : `gamathon-${slugHint}-${stamp}.${ext}`;
    const storagePath = `${folder}/${filename}`;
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
        console.error("[admin] gamathon asset upload error:", uploadError);
        return NextResponse.json(
          { error: "Could not upload asset to Supabase storage." },
          { status: 500 }
        );
      }

      const { data: pub } = supabase.storage
        .from(GAMATHON_ASSETS_BUCKET)
        .getPublicUrl(storagePath);

      return NextResponse.json(
        {
          ok: true,
          url: pub.publicUrl,
          filename: file.name || filename,
          storageBackend: "supabase",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Local filesystem fallback (dev without Supabase credentials)
    const localDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      "gamathon",
      folder
    );
    await mkdir(localDir, { recursive: true });
    await writeFile(path.join(localDir, filename), buffer);

    return NextResponse.json(
      {
        ok: true,
        url: `/uploads/gamathon/${folder}/${filename}`,
        filename: file.name || filename,
        storageBackend: "local",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[admin] POST /api/admin/gamathon/upload error:", err);
    return NextResponse.json(
      { error: "Could not process file upload." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
