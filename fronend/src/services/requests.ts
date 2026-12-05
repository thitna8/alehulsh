/**
 * Requests Service Abstraction — mirrors backend.js SOS lifecycle, privacy guarantees,
 * and offline SOS queueing + Background Sync registration.
 */
import { DEMO_ADDIS_AREAS } from "../data/mockData";
import type { SOSRequest } from "../types";
import { readJSON, storage, writeJSON } from "./storage";

export interface Coords {
  lat: number;
  lng: number;
}

export interface QueuedSOSRecord {
  id: string;
  createdAt: number;
  area: string;
  approxLat?: number;
  approxLng?: number;
  gpsShared: boolean;
  status: "queued_offline";
  triggerSource: "manual" | "voice" | "shortcut";
}

const OFFLINE_SOS_QUEUE_KEY = "alehulish:offlineSosQueue";
export const STALE_SOS_THRESHOLD_MS = 15 * 60 * 1000;

export function toApproxLocation(coords: Coords): Coords {
  return {
    lat: Math.round(coords.lat * 100) / 100,
    lng: Math.round(coords.lng * 100) / 100,
  };
}

export function loadOfflineSOSQueue(): QueuedSOSRecord[] {
  const list = readJSON<QueuedSOSRecord[]>(OFFLINE_SOS_QUEUE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function enqueueOfflineSOS(req: SOSRequest): QueuedSOSRecord[] {
  const existing = loadOfflineSOSQueue().filter((item) => item.id !== req.id);
  const approx =
    req.gpsShared && typeof req.lat === "number" && typeof req.lng === "number"
      ? toApproxLocation({ lat: req.lat, lng: req.lng })
      : null;

  const record: QueuedSOSRecord = {
    id: req.id,
    createdAt: req.createdAt,
    area: req.area,
    approxLat: approx?.lat,
    approxLng: approx?.lng,
    gpsShared: Boolean(req.gpsShared),
    status: "queued_offline",
    triggerSource: req.triggerSource || "manual",
  };

  const next = [record, ...existing];
  writeJSON(OFFLINE_SOS_QUEUE_KEY, next);
  void registerSOSSyncTag();
  return next;
}

export function clearOfflineSOSQueue(): void {
  storage.removeItem(OFFLINE_SOS_QUEUE_KEY);
}

export async function registerSOSSyncTag(): Promise<boolean> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return false;
  try {
    const reg = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    };
    if (reg.sync && typeof reg.sync.register === "function") {
      await reg.sync.register("alehulish-sos-sync");
      return true;
    }
  } catch {
    // Background Sync API unavailable (e.g. Safari/Firefox) — online listener handles fallback
  }
  return false;
}

export function resolveCurrentLocation(locationSharingEnabled: boolean): Promise<{
  area: string;
  address: string;
  lat: number;
  lng: number;
  simulatedWorkersNearby: number;
}> {
  const fallback = DEMO_ADDIS_AREAS[0];
  if (!locationSharingEnabled || typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({
      area: fallback.name,
      address: fallback.address,
      lat: fallback.lat,
      lng: fallback.lng,
      simulatedWorkersNearby: fallback.simulatedWorkers,
    });
  }

  return new Promise((resolve) => {
    const timer = window.setTimeout(() => {
      resolve({
        area: fallback.name,
        address: fallback.address,
        lat: fallback.lat,
        lng: fallback.lng,
        simulatedWorkersNearby: fallback.simulatedWorkers,
      });
    }, 1800);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        resolve({
          area: "Current GPS Area (Addis Ababa)",
          address: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          simulatedWorkersNearby: fallback.simulatedWorkers,
        });
      },
      () => {
        clearTimeout(timer);
        resolve({
          area: fallback.name,
          address: fallback.address,
          lat: fallback.lat,
          lng: fallback.lng,
          simulatedWorkersNearby: fallback.simulatedWorkers,
        });
      },
      { enableHighAccuracy: false, timeout: 1500 }
    );
  });
}

export function getSimulatedNearbyAvailability(): {
  area: string;
  simulatedAvailableCount: number;
  label: string;
} {
  return {
    area: DEMO_ADDIS_AREAS[0].name,
    simulatedAvailableCount: DEMO_ADDIS_AREAS[0].simulatedWorkers,
    label: "Simulated demo availability",
  };
}
