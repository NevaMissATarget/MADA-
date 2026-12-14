import { qrMatrix } from "@/lib/qr";
import type { Catch, Stall } from "@/types/database";

/**
 * PNG poster renderer — draws the bilingual menu board onto an offscreen
 * canvas (A4-ish, 1240×1754 logical @2× = 2480×3508 px, ~300 dpi print).
 * Same editorial system as the DOM board: limestone field, navy band,
 * hairlines, mono data. Arabic is shaped by the platform text engine, and
 * fonts are awaited before drawing so nothing falls back.
 */

const W = 1240;
const H = 1754;
const M = 80; // outer margin

const LIMESTONE = "#F5F1E8";
const PAPER = "#FBF9F3";
const LINE = "#D6CFC2";
const GULF = "#0B2D39";
const TERRACOTTA = "#C85A32";
const EMERALD = "#1A7F5A";

const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"IBM Plex Sans", sans-serif';
const ARABIC = '"IBM Plex Sans Arabic", sans-serif';
const MONO = '"IBM Plex Mono", monospace';

async function ensureFonts(): Promise<void> {
  const faces = [
    "400 88px Instrument Serif",
    "500 30px 'IBM Plex Sans'",
    "600 40px 'IBM Plex Sans'",
    "500 64px 'IBM Plex Sans Arabic'",
    "500 28px 'IBM Plex Mono'",
  ];
  try {
    await Promise.all(faces.map((f) => document.fonts.load(f, "مM60")));
  } catch {
    // proceed with whatever is loaded — layout still works
  }
}

function hairline(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  ctx.save();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function monoText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "left",
) {
  ctx.save();
  ctx.font = `500 ${size}px ${MONO}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y);
  ctx.restore();
}

export async function drawPoster(
  stall: Stall,
  catches: Catch[],
): Promise<Blob> {
  await ensureFonts();

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.scale(scale, scale);

  const live = catches
    .filter((c) => c.status !== "sold")
    .sort(
      (a, b) =>
        Number(b.is_vip) - Number(a.is_vip) ||
        b.price_per_kg_aed - a.price_per_kg_aed,
    )
    .slice(0, 8);

  /* field */
  ctx.fillStyle = LIMESTONE;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(M / 2, M / 2, W - M, H - M);

  /* ── header band ── */
  ctx.fillStyle = GULF;
  ctx.fillRect(M, M, W - 2 * M, 340);

  monoText(ctx, "BAHRI.AI", M + 40, M + 64, 26, LIMESTONE);
  monoText(ctx, stall.code, W - M - 40, M + 64, 26, LIMESTONE, "right");

  const statusText =
    stall.status === "closed" ? "CLOSED" : stall.status === "auction" ? "AUCTION" : "OPEN";
  ctx.fillStyle = stall.status === "closed" ? "rgba(245,241,232,0.25)" : EMERALD;
  const statusW = 150;
  ctx.fillRect(W - M - 40 - statusW, M + 92, statusW, 46);
  ctx.fillStyle = stall.status === "closed" ? LIMESTONE : "#FFFFFF";
  ctx.font = `500 24px ${MONO}`;
  ctx.textAlign = "center";
  ctx.fillText(statusText, W - M - 40 - statusW / 2, M + 123);

  ctx.fillStyle = LIMESTONE;
  ctx.font = `400 84px ${SERIF}`;
  ctx.textAlign = "left";
  ctx.fillText(stall.name_en, M + 40, M + 220);

  ctx.font = `500 58px ${ARABIC}`;
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillText(stall.name_ar, W - M - 40, M + 295);
  ctx.direction = "ltr";
  ctx.textAlign = "left";

  /* ── mono data strip ── */
  const stripY = M + 340 + 56;
  monoText(ctx, `ZONE ${stall.zone}`, M + 40, stripY, 24, GULF);
  monoText(ctx, `HOURS ${stall.hours_en}`, M + 240, stripY, 24, GULF);
  monoText(ctx, stall.hours_ar, M + 240, stripY + 36, 24, GULF);
  if (stall.phone) {
    monoText(ctx, stall.phone, W - M - 40, stripY, 24, GULF, "right");
  }
  hairline(ctx, M + 40, stripY + 60, W - M - 40, stripY + 60);

  /* ── catch rows ── */
  const tableTop = stripY + 110;
  const rowH = 128;
  const tableBottom = tableTop + rowH * Math.max(live.length, 1) + 20;

  monoText(ctx, "SPECIES · النوع", M + 40, tableTop - 24, 22, "rgba(11,45,57,0.6)");
  monoText(ctx, "KG · GRADE", 660, tableTop - 24, 22, "rgba(11,45,57,0.6)", "center");
  monoText(ctx, "AED / KG", W - M - 40, tableTop - 24, 22, "rgba(11,45,57,0.6)", "right");

  if (live.length === 0) {
    ctx.fillStyle = "rgba(11,45,57,0.6)";
    ctx.font = `500 28px ${SANS}`;
    ctx.textAlign = "center";
    ctx.fillText(
      "No catch published today · لا يوجد صيد منشور اليوم",
      W / 2,
      tableTop + 70,
    );
    ctx.textAlign = "left";
  }

  live.forEach((c, i) => {
    const y = tableTop + i * rowH;

    ctx.fillStyle = GULF;
    ctx.font = `600 38px ${SANS}`;
    ctx.fillText(c.species_en, M + 40, y + 52);

    ctx.font = `500 32px ${ARABIC}`;
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(11,45,57,0.75)";
    ctx.fillText(c.species_ar, 640, y + 52);
    ctx.direction = "ltr";
    ctx.textAlign = "left";

    if (c.is_vip) {
      ctx.fillStyle = TERRACOTTA;
      ctx.fillRect(M + 40, y + 70, 84, 34);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `500 20px ${MONO}`;
      ctx.fillText("VIP", M + 40 + 42, y + 94, 84);
      ctx.textAlign = "center";
    }

    if (c.notes_en || c.notes_ar) {
      ctx.fillStyle = "rgba(11,45,57,0.55)";
      ctx.font = `italic 400 24px ${SANS}`;
      const note = c.notes_en ?? "";
      ctx.fillText(note.slice(0, 46), c.is_vip ? M + 140 : M + 40, y + 94);
    }

    monoText(
      ctx,
      `${c.quantity_kg.toFixed(1)} · ${c.grade}`,
      660,
      y + 56,
      28,
      GULF,
      "center",
    );
    monoText(ctx, c.price_per_kg_aed.toFixed(2), W - M - 40, y + 60, 44, GULF, "right");
    monoText(ctx, "AED", W - M - 40, y + 60 + 30, 20, "rgba(11,45,57,0.55)", "right");

    if (i < live.length - 1) {
      hairline(ctx, M + 40, y + rowH - 22, W - M - 40, y + rowH - 22);
    }
  });

  /* ── footer: QR + reference data ── */
  const footTop = Math.max(tableBottom + 60, H - M - 380);
  hairline(ctx, M + 40, footTop - 40, W - M - 40, footTop - 40);

  const qrSize = 280;
  const qrX = W - M - 40 - qrSize;
  const qrY = footTop;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.strokeStyle = LINE;
  ctx.strokeRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);

  const qr = qrMatrix(`${window.location.origin}/stall/${stall.code}`);
  const cell = qrSize / qr.size;
  ctx.fillStyle = GULF;
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.isDark(x, y)) {
        ctx.fillRect(qrX + x * cell, qrY + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
  }

  monoText(ctx, "SCAN FOR LIVE CATCH", M + 40, footTop + 44, 28, GULF);
  ctx.font = `500 30px ${ARABIC}`;
  ctx.fillStyle = "rgba(11,45,57,0.8)";
  ctx.direction = "rtl";
  ctx.fillText("امسح للصيد المباشر", M + 40 + 460, footTop + 44);
  ctx.direction = "ltr";

  monoText(
    ctx,
    `${stall.latitude.toFixed(4)}° N, ${stall.longitude.toFixed(4)}° E · UTC+4`,
    M + 40,
    footTop + 100,
    22,
    "rgba(11,45,57,0.6)",
  );
  monoText(
    ctx,
    "Prices update as the dhows unload · تتحدّث الأسعار لحظة تفريغ اللنشات",
    M + 40,
    footTop + 140,
    20,
    "rgba(11,45,57,0.5)",
  );

  /* terracotta base rule — the VIP accent closes the poster */
  ctx.fillStyle = TERRACOTTA;
  ctx.fillRect(M + 40, H - M - 40, 120, 10);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))),
      "image/png",
    );
  });
}

export async function downloadPoster(
  stall: Stall,
  catches: Catch[],
): Promise<boolean> {
  try {
    const blob = await drawPoster(stall, catches);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bahri-ai-board-${stall.code}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
