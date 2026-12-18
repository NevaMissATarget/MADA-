import { qrMatrix } from "@/lib/qr";
import type { Catch, Stall } from "@/types/database";

/**
 * PNG poster renderer â€” draws the bilingual menu board onto an offscreen
 * canvas (A4-ish, 1240Ã—1754 logical @2Ã— = 2480Ã—3508 px, ~300 dpi print).
 * Same editorial system as the DOM board: limestone field, navy band,
 * hairlines, mono data. Arabic is shaped by the platform text engine, and
 * fonts are awaited before drawing so nothing falls back.
 */

const W = 1240;
const H = 1754;
const M = 80; // outer margin

const LIMESTONE = "#EFF7FA";
const PAPER = "#FFFFFF";
const LINE = "#CFE2EA";
const GULF = "#06323F";
const TERRACOTTA = "#0A7F9C";
const EMERALD = "#13805C";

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
    await Promise.all(faces.map((f) => document.fonts.load(f, "Ù…M60")));
  } catch {
    // proceed with whatever is loaded â€” layout still works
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
  ctx.lineT¶»§q«^