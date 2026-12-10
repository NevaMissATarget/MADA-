"use client";

import type {
  Catch,
  RedCrescentLedgerEntry,
  Stall,
  VipLotReservation,
} from "@/types/database";

const STORAGE_KEY = "mada_device_state_v1";

export interface DeviceMarketState {
  stalls?: Stall[];
  catches?: Catch[];
  reservations?: VipLotReservation[];
  ledger?: RedCrescentLedgerEntry[];
  updatedAt?: string;
}

export function loadDeviceState(): DeviceMarketState {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as DeviceMarketState;
  } catch {
    return {};
  }
}

export function saveDeviceState(patch: Partial<DeviceMarketState>): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadDeviceState();
    const next: DeviceMarketState = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("mada:device-state-updated"));
  } catch {
    // ignore storage quota errors
  }
}

export function clearDeviceState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent("mada:device-state-updated"));
  } catch {
    // ignore
  }
}

export function appendDeviceLedgerEntry(entry: RedCrescentLedgerEntry): void {
  const current = loadDeviceState();
  const ledger = [entry, ...(current.ledger ?? [])].slice(0, 60);
  saveDeviceState({ ledger });
}

export function upsertDeviceReservation(res: VipLotReservation): void {
  const current = loadDeviceState();
  const existing = current.reservations ?? [];
  const next = [res, ...existing.filter((r) => r.reference !== res.reference)];
  saveDeviceState({ reservations: next });
}

export function updateDeviceCatchStatus(
  catchId: string,
  status: Catch["status"],
): void {
  const current = loadDeviceState();
  if (!current.catches) return;
  const next = current.catches.map((c) =>
    c.id === catchId ? { ...c, status } : c,
  );
  saveDeviceState({ catches: next });
}
