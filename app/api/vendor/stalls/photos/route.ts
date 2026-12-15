import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth-session";
import { tryAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 5;
const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type StallPhoto = { url: string; path: string; uploaded_at: string };

export async function POST(request: Request) {
  const user = await getActiveUser();
  if (!user || user.role !== "vendor" || user.authMethod !== "supabase") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const form = await request.formData();
  const stallId = String(form.get("stall_id") ?? "");
  const consent = form.get("photo_permission_confirmed") === "true";
  const file = form.get("photo");

  if (!/^[0-9a-f-]{36}$/i.test(stallId) || !consent || !(file instanceof File)) {
    return NextResponse.json({
      error: "photo_consent_required",
      message: "Confirm that you own the photo or have permission to publish it.",
    }, { status: 400 });
  }

  const extension = MIME_EXTENSIONS[file.type];
  if (!extension || file.size < 1 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({
      error: "invalid_photo",
      message: "Use a JPG, PNG or WebP image up to 5 MB.",
    }, { status: 400 });
  }

  const admin = tryAdminClient();
  if (!admin) return NextResponse.json({ error: "service_unavailable" }, { status: 503 });

  const { data: stall, error: lookupError } = await admin
    .from("stalls")
    .select("id,photos")
    .eq("id", stallId)
    .eq("vendor_id", user.id)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({
      error: "photo_migration_required",
      message: "Apply migration-006-vendor-approval-photos.sql before uploading photos.",
    }, { status: 503 });
  }
  if (!stall) return NextResponse.json({ error: "stall_not_found" }, { status: 404 });

  const photos = Array.isArray(stall.photos) ? stall.photos as StallPhoto[] : [];
  if (photos.length >= MAX_PHOTOS) {
    return NextResponse.json({ error: "photo_limit_reached", message: "A stall can show up to five photos." }, { status: 409 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const isJpeg =
    file.type === "image/jpeg" &&
    bytes.length >= 3 &&
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    file.type === "image/png" &&
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const isWebp =
    file.type === "image/webp" &&
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";

  if (!isJpeg && !isPng && !isWebp) {
    return NextResponse.json({
      error: "invalid_photo_content",
      message: "The file content does not match a supported image format.",
    }, { status: 400 });
  }

  const path = `${user.id}/${stallId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from("stall-photos")
    .upload(path, bytes, { contentType: file.type, upsert: false });

  if (uploadError) {
    return NextResponse.json({ error: "photo_upload_failed", message: uploadError.message }, { status: 500 });
  }

  const { data: publicUrl } = admin.storage.from("stall-photos").getPublicUrl(path);
  const nextPhoto: StallPhoto = {
    url: publicUrl.publicUrl,
    path,
    uploaded_at: new Date().toISOString(),
  };

  const { data: updated, error: updateError } = await admin
    .from("stalls")
    .update({
      photos: [...photos, nextPhoto],
      photo_consent_at: new Date().toISOString(),
      photo_consent_by: user.id,
    })
    .eq("id", stallId)
    .eq("vendor_id", user.id)
    .select("photos,photo_consent_at")
    .single();

  if (updateError) {
    await admin.storage.from("stall-photos").remove([path]);
    return NextResponse.json({ error: "photo_metadata_save_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, photos: updated.photos ?? [] });
}
