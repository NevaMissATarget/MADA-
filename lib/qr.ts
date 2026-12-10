import QRCode from "qrcode";

/**
 * Minimal QR-code matrix helper shared by the on-screen menu board (SVG)
 * and the PNG poster (canvas). Uses the `qrcode` encoder locally — no
 * third-party image API, no network round-trip.
 */
export interface QrMatrix {
  size: number;
  isDark(x: number, y: number): boolean;
}

export function qrMatrix(text: string): QrMatrix {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const { size, data } = qr.modules;
  return {
    size,
    isDark: (x: number, y: number) => data[y * size + x] === 1,
  };
}
