/**
 * Requests Service Abstraction — wires server.js SOS endpoints + SSE streams
 * when signed in under VITE_API_MODE="live", with local offline queueing & demo fallback.
 */
import { DEMO_ADDIS_AREAS } from "../data/mockData";
import type { ContactChannel, SOSRequest, SOSStatus, TrustedContact } from "../types";
import { apiClient, openEventStream, type ApiErrorPayload, type EventStreamHandle } from "./apiClient";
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

export interface ServerRequestSnapshot {
  id: string;
  status: "offered" | "accepted" | "declined" | "none" | "cancelled" | "completed";
  offeredHelperId?: string | null;
  acceptedHelperId?: string | null;
  distanceKm?: number | null;
  offerExpiresAt?: number | null;
  createdAt?: number;
  acceptedAt?: number | null;
  completedAt?: number | null;
  cancelledAt?: number | null;
  fallbackTriggered?: boolean;
  fallbackTriggeredAt?: number | null;
  approxLocation?: { lat: number; lng: number };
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
    // Background Sync API unavailable — online listener handles fallback
  }
  return false;
}

export function mapServerSnapshotToStatus(snapshot: ServerRequestSnapshot): SOSStatus {
  if (snapshot.status === "cancelled") return "cancelled";
  if (snapshot.status === "completed") return "completed";
  if (snapshot.status === "accepted") return "accepted";
  if (snapshot.status === "none") return "none_available";
  if (snapshot.fallbackTriggered) return "none_available";
  if (snapshot.status === "offered" && snapshot.offeredHelperId) return "worker_found";
  return "searching";
}

export async function createLiveSOSRequest(location: Coords) {
  return apiClient.post<{
    id: string;
    status: ServerRequestSnapshot["status"];
    offeredHelperId: string | null;
    distanceKm: number | null;
    triedHelperIds: string[];
    womanVerified: boolean;
    serverManaged: boolean;
  }>("/api/requests", {
    location,
    serverManaged: true,
  });
}

export function watchLiveSOSRequest(
  requestId: string,
  onSnapshot: (snapshot: ServerRequestSnapshot | null) => void,
  onError?: (err: ApiErrorPayload) => void
): EventStreamHandle {
  return openEventStream(`/api/requests/${encodeURIComponent(requestId)}/watch`, {
    events: {
      snapshot: (data) => onSnapshot((data as ServerRequestSnapshot | null) ?? null),
      error: (err) => {
        if (err && typeof err === "object") {
          const e = err as { code?: string; message?: string };
          onError?.({ code: e.code || "sse-error", message: e.message || "Request stream error." });
        }
      },
    },
    onError,
  });
}

export async function pushLiveSOSLocation(requestId: string, location: Coords) {
  return apiClient.post<{ location: Coords & { updatedAt: number } }>(
    `/api/requests/${encodeURIComponent(requestId)}/location`,
    { location }
  );
}

export async function cancelLiveSOSRequest(requestId: string) {
  return apiClient.post<{ id: string; status: "cancelled" }>(
    `/api/requests/${encodeURIComponent(requestId)}/cancel`
  );
}

export async function completeLiveSOSRequest(requestId: string) {
  return apiClient.post<{ id: string; status: "completed" }>(
    `/api/requests/${encodeURIComponent(requestId)}/complete`
  );
}

export async function submitHelperReport(requestId: string, helperId: string, reason: string) {
  return apiClient.post<{ id: string; status: string }>("/api/reports", {
    requestId,
    helperId,
    reason,
  });
}

export async function fetchServerContacts(): Promise<TrustedContact[]> {
  const res = await apiClient.get<{
    contacts: Array<{ name: string; phone: string; channel?: ContactChannel }>;
  }>("/api/contacts");
  const list = Array.isArray(res.contacts) ? res.contacts : [];
  return list.slice(0, 5).map((c, idx) => ({
    id: `srv-c-${idx}-${c.phone}`,
    name: c.name,
    phone: c.phone,
    channel: c.channel && ["sms", "voice", "both"].includes(c.channel) ? c.channel : "sms",
    isEmergency: true,
  }));
}

export async function syncServerContacts(contacts: TrustedContact[]): Promise<TrustedContact[]> {
  const payload = contacts.slice(0, 5).map((c) => ({
    name: c.name,
    phone: c.phone,
    channel: c.channel || "sms",
  }));
  const res = await apiClient.post<{
    contacts: Array<{ name: string; phone: string; channel?: ContactChannel }>;
  }>("/api/contacts", { contacts: payload });
  const saved = Array.isArray(res.contacts) ? res.contacts : payload;
  return saved.map((c, idx) => ({
    id: contacts[idx]?.id || `srv-c-${idx}`,
    name: c.name,
    phone: c.phone,
    relation: contacts[idx]?.relation,
    channel: c.channel && ["sms", "voice", "both"].includes(c.channel) ? c.channel : "sms",
    isEmergency: contacts[idx]?.isEmergency ?? true,
  }));
}

const WEB_PUSH_TOKEN_KEY = "alehulish:webPushToken";

export function getOrCreateWebPushToken(): string {
  const existing = storage.getItem(WEB_PUSH_TOKEN_KEY);
  if (existing) return existing;
  const generated =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `web-push-${crypto.randomUUID()}`
      : `web-push-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  storage.setItem(WEB_PUSH_TOKEN_KEY, generated);
  return generated;
}

export async function registerWebPushDevice(customPushToken?: string) {
  const pushToken = customPushToken || getOrCreateWebPushToken();
  return apiClient.post<{ platform: string; pushToken: string | null; updatedAt: number }>(
    "/api/devices/register",
    {
      platform: "web",
      pushToken,
    }
  );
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
