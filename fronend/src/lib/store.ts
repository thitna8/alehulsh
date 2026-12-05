import { useSyncExternalStore } from "react";
import type {
  AppState,
  CoachMessage,
  Language,
  Payment,
  PlanType,
  PrivateNote,
  Role,
  SOSRequest,
  SOSStatus,
  TrustedContact,
  VoiceGuardConfig,
  WorkerRequest,
  WorkerTab,
} from "../types";
import { ACCEPT_DELAY_MS, OFFER_WINDOW_MS, SEARCH_TIMEOUT_MS, VOICE_COUNTDOWN_MS } from "../constants";
import {
  DEMO_ADDIS_AREAS,
  INITIAL_ADMIN_APPEALS,
  INITIAL_ADMIN_PAYMENTS,
  INITIAL_ADMIN_REVIEWS,
  INITIAL_ADMIN_WORKERS,
  INITIAL_FUND_ALLOCATIONS,
  INITIAL_WORKER_PAYOUTS,
  INITIAL_WORKER_QUEUE,
} from "../data/mockData";
import {
  clearDiscretionStorage,
  getNeutralNotifications,
  getStoredLocationConsent,
  hasAppPin,
  isAppLocked,
  loadPrivateNotes,
  lockWithPin,
  removeAppPin,
  savePrivateNotes,
  setAppPin as savePinStorage,
  setNeutralNotificationsPref,
  setStoredLocationConsent,
  unlockWithPin,
} from "../services/discretion";
import {
  ApiClientError,
  getAuthToken,
  isLiveApiEnabled,
  type EventStreamHandle,
} from "../services/apiClient";
import { authService } from "../services/auth";
import {
  cancelLiveSOSRequest,
  clearOfflineSOSQueue,
  completeLiveSOSRequest,
  createLiveSOSRequest,
  enqueueOfflineSOS,
  fetchServerContacts,
  loadOfflineSOSQueue,
  mapServerSnapshotToStatus,
  pushLiveSOSLocation,
  registerWebPushDevice,
  resolveCurrentLocation,
  STALE_SOS_THRESHOLD_MS,
  submitHelperReport,
  syncServerContacts,
  watchLiveSOSRequest,
  type ServerRequestSnapshot,
} from "../services/requests";
import { fetchServerVoicePhrase, saveServerVoicePhrase } from "../services/voiceTrigger";
import { readJSON, storage, writeJSON } from "../services/storage";

const KEYS = {
  profile: "alehulish:profile",
  contacts: "alehulish:contacts",
  subscription: "alehulish:subscription",
  settings: "alehulish:settings",
  voiceGuard: "alehulish:voiceGuard",
  sos: "alehulish:sos",
  lessons: "alehulish:lessons",
  coach: "alehulish:coach",
  onboarded: "alehulish:onboarded",
  role: "alehulish:role",
  screen: "alehulish:screen",
  workerTab: "alehulish:workerTab",
  language: "alehulish:language",
  workerQueue: "alehulish:workerQueue",
  workerPayouts: "alehulish:workerPayouts",
  workerAvailable: "alehulish:workerAvailable",
};

const DEFAULT_VOICE_GUARD: VoiceGuardConfig = {
  armed: false,
  language: "en",
  customPhrase: "",
  optInAiVerification: false,
  wakeLockEnabled: true,
};

const DEFAULT_STATE: AppState = {
  role: "user",
  authSession: null,
  screen: "onboarding",
  workerTab: "dashboard",
  language: "en",
  onboarded: false,
  profile: null,
  contacts: [],
  subscription: { plan: "none", payments: [] },
  settings: {
    offline: false,
    locationSharing: true,
    discreetMode: false,
    noWorkersDemo: false,
    neutralNotifications: true,
    sosConfirmMode: "countdown_5s",
  },
  voiceGuard: DEFAULT_VOICE_GUARD,
  privateNotes: [],
  locationConsent: false,
  locked: false,
  hasPin: false,
  sosRequest: null,
  queuedOfflineCount: 0,
  staleQueuedSos: false,
  isBrowserOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
  workerQueue: INITIAL_WORKER_QUEUE,
  workerPayouts: INITIAL_WORKER_PAYOUTS,
  workerAvailable: true,
  lessons: { completedIds: [] },
  coachMessages: [],
  adminWorkers: INITIAL_ADMIN_WORKERS,
  adminPayments: INITIAL_ADMIN_PAYMENTS,
  adminAppeals: INITIAL_ADMIN_APPEALS,
  adminReviews: INITIAL_ADMIN_REVIEWS,
  fundAllocations: INITIAL_FUND_ALLOCATIONS,
  quickExit: false,
};

function loadState(): AppState {
  const neutralNotifications = getNeutralNotifications();
  const savedSettings = readJSON(KEYS.settings, DEFAULT_STATE.settings);
  return {
    ...DEFAULT_STATE,
    profile: readJSON(KEYS.profile, null),
    contacts: readJSON(KEYS.contacts, []),
    subscription: readJSON(KEYS.subscription, DEFAULT_STATE.subscription),
    settings: { ...DEFAULT_STATE.settings, ...savedSettings, neutralNotifications },
    voiceGuard: { ...DEFAULT_VOICE_GUARD, ...readJSON(KEYS.voiceGuard, DEFAULT_VOICE_GUARD), armed: false },
    privateNotes: loadPrivateNotes(),
    locationConsent: getStoredLocationConsent(),
    locked: isAppLocked(),
    hasPin: hasAppPin(),
    sosRequest: readJSON(KEYS.sos, null),
    queuedOfflineCount: loadOfflineSOSQueue().length,
    staleQueuedSos: false,
    isBrowserOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    lessons: readJSON(KEYS.lessons, { completedIds: [] }),
    coachMessages: readJSON(KEYS.coach, []),
    onboarded: readJSON(KEYS.onboarded, false),
    authSession: authService.getCurrentSession(),
    role: readJSON(KEYS.role, "user") || authService.getCurrentSession()?.role || "user",
    screen: readJSON(KEYS.screen, "onboarding"),
    workerTab: readJSON(KEYS.workerTab, "dashboard"),
    language: readJSON(KEYS.language, "en"),
    workerQueue: readJSON(KEYS.workerQueue, INITIAL_WORKER_QUEUE),
    workerPayouts: readJSON(KEYS.workerPayouts, INITIAL_WORKER_PAYOUTS),
    workerAvailable: readJSON(KEYS.workerAvailable, true),
  };
}

let state: AppState = loadState();
const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

function persist() {
  writeJSON(KEYS.profile, state.profile);
  writeJSON(KEYS.contacts, state.contacts);
  writeJSON(KEYS.subscription, state.subscription);
  writeJSON(KEYS.settings, state.settings);
  writeJSON(KEYS.voiceGuard, state.voiceGuard);
  writeJSON(KEYS.sos, state.sosRequest);
  writeJSON(KEYS.lessons, state.lessons);
  writeJSON(KEYS.coach, state.coachMessages);
  writeJSON(KEYS.onboarded, state.onboarded);
  writeJSON(KEYS.role, state.role);
  writeJSON(KEYS.screen, state.screen);
  writeJSON(KEYS.workerTab, state.workerTab);
  writeJSON(KEYS.language, state.language);
  writeJSON(KEYS.workerQueue, state.workerQueue);
  writeJSON(KEYS.workerPayouts, state.workerPayouts);
  writeJSON(KEYS.workerAvailable, state.workerAvailable);
}

function commit(patch: Partial<AppState>) {
  state = { ...state, ...patch };
  persist();
  notify();
}

/* --- SOS state machine --- */
let sosTimer: number | null = null;
let submitTimer: number | null = null;
let offerTimer: number | null = null;
let arriveTimer: number | null = null;
let liveSosStream: EventStreamHandle | null = null;
let geoWatchId: number | null = null;
let lastLocationPushAt = 0;

function stopLiveTracking() {
  if (liveSosStream) {
    liveSosStream.close();
    liveSosStream = null;
  }
  if (geoWatchId !== null && typeof navigator !== "undefined" && navigator.geolocation) {
    navigator.geolocation.clearWatch(geoWatchId);
    geoWatchId = null;
  }
  lastLocationPushAt = 0;
}

function clearSOSTimers() {
  stopLiveTracking();
  if (sosTimer) {
    clearTimeout(sosTimer);
    sosTimer = null;
  }
  if (submitTimer) {
    clearTimeout(submitTimer);
    submitTimer = null;
  }
  if (offerTimer) {
    clearTimeout(offerTimer);
    offerTimer = null;
  }
  if (arriveTimer) {
    clearTimeout(arriveTimer);
    arriveTimer = null;
  }
}

function shouldUseLiveSos(): boolean {
  return isLiveApiEnabled() && Boolean(getAuthToken());
}

function startLiveLocationWatch(requestId: string) {
  if (!state.settings.locationSharing) return;
  if (typeof navigator === "undefined" || !navigator.geolocation) return;
  if (geoWatchId !== null) {
    navigator.geolocation.clearWatch(geoWatchId);
  }
  geoWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      const now = Date.now();
      if (now - lastLocationPushAt < 3000) return;
      lastLocationPushAt = now;
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      if (state.sosRequest && state.sosRequest.id === requestId) {
        commit({
          sosRequest: {
            ...state.sosRequest,
            lat,
            lng,
            address: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          },
        });
      }
      void pushLiveSOSLocation(requestId, { lat, lng }).catch(() => {});
    },
    () => {
      // Ignore transient watch errors; initial coordinates remain active
    },
    { enableHighAccuracy: true, maximumAge: 5000 }
  );
}

function applyServerSnapshot(snapshot: ServerRequestSnapshot | null) {
  if (!snapshot || !state.sosRequest) return;
  const nextStatus = mapServerSnapshotToStatus(snapshot);
  const helperId = snapshot.acceptedHelperId || snapshot.offeredHelperId || state.sosRequest.workerId;
  const helperLabel = helperId
    ? helperId === "helper-1"
      ? "Test Helper 1"
      : helperId === "helper-2"
      ? "Test Helper 2"
      : helperId
    : state.sosRequest.workerName;

  if (["cancelled", "completed", "none_available"].includes(nextStatus)) {
    stopLiveTracking();
  }

  commit({
    sosRequest: {
      ...state.sosRequest,
      id: snapshot.id,
      status: nextStatus,
      workerId: helperId || undefined,
      offeredHelperId: snapshot.offeredHelperId || state.sosRequest.offeredHelperId,
      workerName: helperLabel,
      distanceKm: snapshot.distanceKm ?? state.sosRequest.distanceKm,
      workerEta:
        snapshot.distanceKm != null
          ? Math.max(2, Math.round(snapshot.distanceKm * 4))
          : state.sosRequest.workerEta,
      offerSentAt: snapshot.offerExpiresAt ? snapshot.offerExpiresAt - OFFER_WINDOW_MS : state.sosRequest.offerSentAt,
      offerExpiresAt: snapshot.offerExpiresAt ?? undefined,
      acceptedAt: snapshot.acceptedAt ?? state.sosRequest.acceptedAt,
      completedAt: snapshot.completedAt ?? state.sosRequest.completedAt,
      fallbackTriggered: Boolean(snapshot.fallbackTriggered),
      isLiveServer: true,
    },
  });
}

async function dispatchToLiveServer(req: SOSRequest) {
  const lat = req.lat ?? DEMO_ADDIS_AREAS[0].lat;
  const lng = req.lng ?? DEMO_ADDIS_AREAS[0].lng;

  const created = await createLiveSOSRequest({ lat, lng });
  const initialStatus: SOSStatus =
    created.status === "none"
      ? "none_available"
      : created.status === "offered" && created.offeredHelperId
      ? "worker_found"
      : "searching";

  const liveReq: SOSRequest = {
    ...req,
    id: created.id,
    status: initialStatus,
    offeredHelperId: created.offeredHelperId || undefined,
    workerId: created.offeredHelperId || undefined,
    workerName:
      created.offeredHelperId === "helper-1"
        ? "Test Helper 1"
        : created.offeredHelperId === "helper-2"
        ? "Test Helper 2"
        : created.offeredHelperId || undefined,
    distanceKm: created.distanceKm ?? undefined,
    offerSentAt: created.status === "offered" ? Date.now() : undefined,
    offerExpiresAt: created.status === "offered" ? Date.now() + OFFER_WINDOW_MS : undefined,
    isLiveServer: true,
  };

  commit({ sosRequest: liveReq });

  if (initialStatus !== "none_available") {
    liveSosStream = watchLiveSOSRequest(created.id, applyServerSnapshot, () => {
      // Keep current state on transient SSE disconnect; browser EventSource auto-reconnects
    });
    startLiveLocationWatch(created.id);
  }
}

function startSOSSearch() {
  clearSOSTimers();
  const st = state.settings;
  if (st.noWorkersDemo) {
    sosTimer = window.setTimeout(() => {
      if (!state.sosRequest || state.sosRequest.status === "cancelled") return;
      commit({ sosRequest: { ...state.sosRequest, status: "none_available" } });
    }, SEARCH_TIMEOUT_MS);
    return;
  }

  // Stage 1 -> Stage 2: Worker found (offer sent — 10s window)
  sosTimer = window.setTimeout(() => {
    if (!state.sosRequest || state.sosRequest.status === "cancelled") return;
    commit({
      sosRequest: {
        ...state.sosRequest,
        status: "worker_found",
        offerSentAt: Date.now(),
        offeredHelperId: "helper-1",
        workerId: "helper-1",
        workerName: "Marta Bekele",
      },
    });

    // Stage 2 -> Stage 3: Worker accepts within 10s offer window (unlocks exact pin)
    offerTimer = window.setTimeout(() => {
      if (!state.sosRequest || state.sosRequest.status === "cancelled") return;
      commit({
        sosRequest: {
          ...state.sosRequest,
          status: "accepted",
          acceptedAt: Date.now(),
          workerId: "helper-1",
          workerName: "Marta Bekele",
          workerEta: 6,
        },
      });

      // Stage 3 -> Stage 4: Worker arriving / arrived confirmation
      arriveTimer = window.setTimeout(() => {
        if (!state.sosRequest || state.sosRequest.status === "cancelled") return;
        commit({
          sosRequest: {
            ...state.sosRequest,
            status: "arriving",
            arrivedAt: Date.now(),
          },
        });
      }, Math.min(OFFER_WINDOW_MS, 6000));
    }, 4500);
  }, ACCEPT_DELAY_MS);
}

function getActiveSos(reqId: string): SOSRequest | null {
  const req = state.sosRequest;
  if (!req || req.id !== reqId || req.status === "cancelled") return null;
  return req;
}

function isEffectivelyOnline(): boolean {
  const browserOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
  return browserOnline && !state.settings.offline;
}

async function beginStage1Search(reqId: string, useGps: boolean, manualArea?: string) {
  const active = getActiveSos(reqId);
  if (!active) return;

  const updatedReq: SOSRequest = {
    ...active,
    createdAt: Date.now(),
    gpsShared: useGps,
    area: manualArea?.trim() || active.area,
  };

  // Offline SOS Queueing (Rule #1 & #2: never block SOS when offline)
  if (!isEffectivelyOnline()) {
    const queuedList = enqueueOfflineSOS({ ...updatedReq, status: "queued_offline" });
    commit({
      sosRequest: { ...updatedReq, status: "queued_offline" },
      queuedOfflineCount: queuedList.length,
      staleQueuedSos: false,
    });
    return;
  }

  commit({
    sosRequest: {
      ...updatedReq,
      status: "submitted",
    },
  });

  let finalReq: SOSRequest = {
    ...updatedReq,
    status: "searching",
  };

  if (useGps) {
    const resolved = await resolveCurrentLocation(true);
    const latest = getActiveSos(reqId);
    if (!latest) return;
    finalReq = {
      ...latest,
      area: resolved.area,
      address: resolved.address,
      lat: resolved.lat,
      lng: resolved.lng,
      gpsShared: true,
      status: "searching",
    };
  }
  commit({ sosRequest: finalReq });

  if (shouldUseLiveSos()) {
    try {
      await dispatchToLiveServer(finalReq);
      return;
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "network-error" && !isEffectivelyOnline()) {
        const queuedList = enqueueOfflineSOS({ ...finalReq, status: "queued_offline" });
        commit({
          sosRequest: { ...finalReq, status: "queued_offline" },
          queuedOfflineCount: queuedList.length,
          staleQueuedSos: false,
        });
        return;
      }
      // Graceful fallback to local demo simulation if server unreachable
    }
  }

  startSOSSearch();
}

export async function flushOfflineSOSQueue(forceIfStale = false) {
  if (!isEffectivelyOnline()) return;
  const queue = loadOfflineSOSQueue();
  if (queue.length === 0) {
    if (state.queuedOfflineCount !== 0 || state.staleQueuedSos) {
      commit({ queuedOfflineCount: 0, staleQueuedSos: false });
    }
    return;
  }

  const head = queue[0];
  const isStale = Date.now() - head.createdAt >= STALE_SOS_THRESHOLD_MS;
  if (isStale && !forceIfStale) {
    commit({ queuedOfflineCount: queue.length, staleQueuedSos: true });
    return;
  }

  clearOfflineSOSQueue();
  const nextReq: SOSRequest = {
    id: head.id,
    status: "submitted",
    createdAt: Date.now(),
    area: head.area,
    lat: head.approxLat ?? state.sosRequest?.lat ?? DEMO_ADDIS_AREAS[0].lat,
    lng: head.approxLng ?? state.sosRequest?.lng ?? DEMO_ADDIS_AREAS[0].lng,
    gpsShared: head.gpsShared,
    checkInStatus: "pending",
    triggerSource: head.triggerSource,
  };
  commit({
    sosRequest: nextReq,
    queuedOfflineCount: 0,
    staleQueuedSos: false,
  });

  if (shouldUseLiveSos()) {
    try {
      await dispatchToLiveServer(nextReq);
      return;
    } catch {
      // Fallback to local demo timer below
    }
  }

  submitTimer = window.setTimeout(() => {
    const latest = getActiveSos(nextReq.id);
    if (!latest) return;
    commit({ sosRequest: { ...latest, status: "searching" } });
    startSOSSearch();
  }, 1000);
}

export function dismissQueuedSOS() {
  clearOfflineSOSQueue();
  commit({
    queuedOfflineCount: 0,
    staleQueuedSos: false,
    sosRequest:
      state.sosRequest?.status === "queued_offline"
        ? { ...state.sosRequest, status: "cancelled" }
        : state.sosRequest,
  });
}

export async function triggerSOS(source: "manual" | "voice" | "shortcut" = "manual") {
  clearSOSTimers();
  const fallback = DEMO_ADDIS_AREAS[0];
  const needsConsent = source === "manual" && !state.locationConsent;
  const needsCountdown = !needsConsent && source === "manual" && state.settings.sosConfirmMode === "countdown_5s";

  const initialStatus = needsConsent ? "consent" : needsCountdown ? "countdown" : "searching";

  const initialReq: SOSRequest = {
    id: `SOS-${Date.now().toString().slice(-5)}`,
    status: initialStatus,
    createdAt: Date.now(),
    area: fallback.name,
    address: fallback.address,
    lat: fallback.lat,
    lng: fallback.lng,
    gpsShared: state.settings.locationSharing,
    checkInStatus: "pending",
    triggerSource: source,
  };
  commit({ role: "user", onboarded: true, sosRequest: initialReq, screen: "request-status" });

  if (initialStatus === "countdown") {
    submitTimer = window.setTimeout(() => {
      void beginStage1Search(initialReq.id, state.settings.locationSharing);
    }, VOICE_COUNTDOWN_MS);
  } else if (initialStatus === "searching") {
    await beginStage1Search(initialReq.id, state.settings.locationSharing);
  }
}

export async function confirmSOSConsent(options: { useGps: boolean; manualArea?: string }) {
  if (!state.sosRequest) return;
  setStoredLocationConsent(true);
  commit({
    locationConsent: true,
    settings: { ...state.settings, locationSharing: options.useGps },
  });

  const reqId = state.sosRequest.id;
  if (state.settings.sosConfirmMode === "countdown_5s") {
    clearSOSTimers();
    commit({
      sosRequest: {
        ...state.sosRequest,
        status: "countdown",
        createdAt: Date.now(),
        gpsShared: options.useGps,
        area: options.manualArea?.trim() || state.sosRequest.area,
      },
    });
    submitTimer = window.setTimeout(() => {
      void beginStage1Search(reqId, options.useGps, options.manualArea);
    }, VOICE_COUNTDOWN_MS);
  } else {
    await beginStage1Search(reqId, options.useGps, options.manualArea);
  }
}

export async function dispatchSOSNow() {
  if (!state.sosRequest) return;
  clearSOSTimers();
  await beginStage1Search(state.sosRequest.id, Boolean(state.sosRequest.gpsShared), state.sosRequest.area);
}

export function cancelSOS() {
  const current = state.sosRequest;
  clearSOSTimers();
  clearOfflineSOSQueue();
  if (!current) {
    commit({ queuedOfflineCount: 0, staleQueuedSos: false });
    return;
  }
  if (current.isLiveServer && shouldUseLiveSos()) {
    void cancelLiveSOSRequest(current.id).catch(() => {});
  }
  commit({
    sosRequest: { ...current, status: "cancelled" },
    queuedOfflineCount: 0,
    staleQueuedSos: false,
  });
}

export function resetSOS() {
  clearSOSTimers();
  clearOfflineSOSQueue();
  commit({ sosRequest: null, queuedOfflineCount: 0, staleQueuedSos: false, screen: "home" });
}

export function completeSOS(checkInStatus: "confirmed_safe" | "silent_protected" = "confirmed_safe") {
  const current = state.sosRequest;
  clearSOSTimers();
  if (!current) return;
  if (current.isLiveServer && shouldUseLiveSos()) {
    void completeLiveSOSRequest(current.id).catch(() => {});
  }
  commit({
    sosRequest: {
      ...current,
      status: "completed",
      completedAt: Date.now(),
      checkInStatus,
    },
  });
}

export async function reportSOSHelper(reason: string): Promise<{ ok: boolean; error?: string }> {
  const current = state.sosRequest;
  const helperId = current?.workerId || current?.offeredHelperId;
  if (!current || !helperId) {
    return { ok: false, error: "No helper assigned to this request yet." };
  }
  if (current.isLiveServer && shouldUseLiveSos()) {
    await submitHelperReport(current.id, helperId, reason);
  }
  const existing = current.reportedHelperIds || [];
  if (!existing.includes(helperId)) {
    commit({
      sosRequest: {
        ...current,
        reportedHelperIds: [...existing, helperId],
      },
    });
  }
  return { ok: true };
}

/* --- Actions --- */
export function setRole(role: AppState["role"]) {
  commit({
    role,
    screen: role === "user" ? (state.onboarded ? "home" : "onboarding") : role === "worker" ? "worker" : "admin",
  });
}

export function setScreen(screen: AppState["screen"]) {
  commit({ screen });
}

export function setWorkerTab(workerTab: WorkerTab) {
  commit({ workerTab });
}

export function setLanguage(language: Language) {
  commit({ language });
}

export function setOnboarded() {
  commit({ onboarded: true, screen: "home" });
}

export function setProfile(profile: AppState["profile"]) {
  commit({ profile });
}

export function setQuickExit(v: boolean) {
  commit({ quickExit: v });
}

export function setLocationConsent(accepted: boolean) {
  setStoredLocationConsent(accepted);
  commit({ locationConsent: accepted });
}

/* --- PIN Lock & Discretion --- */
export function setupAppPin(pin: string) {
  savePinStorage(pin);
  commit({ hasPin: true, locked: false });
}

export function lockApp(): boolean {
  if (!hasAppPin()) return false;
  lockWithPin();
  commit({ locked: true });
  return true;
}

export function unlockApp(pin: string): boolean {
  const ok = unlockWithPin(pin);
  if (ok) commit({ locked: false });
  return ok;
}

export function deleteAppPin() {
  removeAppPin();
  commit({ hasPin: false, locked: false });
}

export function addPrivateNote(label: string, content: string) {
  const next: PrivateNote = {
    id: `note-${Date.now()}`,
    label: label.trim() || `Private Note ${state.privateNotes.length + 1}`,
    content: content.trim(),
    createdAt: new Date().toISOString(),
    mode: "note",
    sharedAutomatically: false,
  };
  const updated = [next, ...state.privateNotes];
  savePrivateNotes(updated);
  commit({ privateNotes: updated });
}

export function removePrivateNote(id: string) {
  const updated = state.privateNotes.filter((n) => n.id !== id);
  savePrivateNotes(updated);
  commit({ privateNotes: updated });
}

export function clearAllHistory() {
  clearSOSTimers();
  Object.values(KEYS).forEach((k) => storage.removeItem(k));
  clearDiscretionStorage();
  commit({
    ...DEFAULT_STATE,
    onboarded: true,
    screen: "home",
    role: "user",
  });
}

/* --- Voice Guard --- */
let voicePhraseSyncTimer: number | null = null;

export function setVoiceGuard(patch: Partial<VoiceGuardConfig>) {
  const next = { ...state.voiceGuard, ...patch };
  commit({ voiceGuard: next });

  if (
    shouldUseLiveSos() &&
    (typeof patch.language === "string" ||
      typeof patch.customPhrase === "string" ||
      typeof patch.optInAiVerification === "boolean")
  ) {
    if (voicePhraseSyncTimer) clearTimeout(voicePhraseSyncTimer);
    voicePhraseSyncTimer = window.setTimeout(() => {
      void saveServerVoicePhrase({
        language: next.language,
        customPhrase: next.customPhrase,
        optInAiVerification: next.optInAiVerification,
      }).catch(() => {});
    }, 350);
  }
}

/* --- Contacts (synced up to 5 with GET/POST /api/contacts) --- */
function syncContactsToServer(contacts: TrustedContact[]) {
  if (!shouldUseLiveSos()) return;
  void syncServerContacts(contacts).catch(() => {});
}

export function addContact(c: TrustedContact) {
  const next = [...state.contacts, { ...c, channel: c.channel || "sms" }];
  commit({ contacts: next });
  syncContactsToServer(next);
}

export function updateContact(id: string, patch: Partial<TrustedContact>) {
  const next = state.contacts.map((c) => (c.id === id ? { ...c, ...patch } : c));
  commit({ contacts: next });
  syncContactsToServer(next);
}

export function removeContact(id: string) {
  const next = state.contacts.filter((c) => c.id !== id);
  commit({ contacts: next });
  syncContactsToServer(next);
}

/* --- Settings & Subscription --- */
export function setSettings(patch: Partial<AppState["settings"]>) {
  if (typeof patch.neutralNotifications === "boolean") {
    setNeutralNotificationsPref(patch.neutralNotifications);
  }
  commit({ settings: { ...state.settings, ...patch } });
  if (patch.offline === false) {
    void flushOfflineSOSQueue();
  }
}

export function subscribePlan(plan: PlanType) {
  const payments: Payment[] = [...state.subscription.payments];
  const now = new Date().toISOString().slice(0, 10);
  if (plan !== "none") {
    const amount = plan === "monthly" ? 10 : 30;
    payments.unshift({
      id: `pay-${Date.now()}`,
      date: now,
      amount,
      description: `${plan === "monthly" ? "Monthly" : "Quarterly"} plan (Simulated)`,
      status: "completed",
    });
  }
  commit({ subscription: { plan, startedAt: now, payments } });
}

export function registerProfile(name: string, phone: string) {
  const payments: Payment[] = [...state.subscription.payments];
  const alreadyReg = Boolean(state.profile?.registered);
  if (!alreadyReg) {
    payments.unshift({
      id: `reg-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      amount: 20,
      description: "One-time registration (Simulated)",
      status: "completed",
    });
  }
  commit({
    profile: { name, phone, registered: true, registeredAt: state.profile?.registeredAt || new Date().toISOString().slice(0, 10) },
    subscription: { ...state.subscription, payments },
  });
}

export function logoutDemoUser() {
  clearSOSTimers();
  void authService.signOut();
  commit({
    authSession: null,
    profile: null,
    subscription: { plan: "none", payments: [] },
    sosRequest: null,
    screen: "home",
  });
}

export async function hydrateLiveSessionData(roleOverride?: Role) {
  if (!shouldUseLiveSos()) return;
  const activeRole = roleOverride || state.role;

  try {
    const [remoteContacts, remoteVoice] = await Promise.all([
      fetchServerContacts().catch(() => null),
      fetchServerVoicePhrase().catch(() => null),
    ]);
    const patch: Partial<AppState> = {};
    if (remoteContacts && remoteContacts.length > 0) {
      patch.contacts = remoteContacts;
    }
    if (remoteVoice) {
      patch.voiceGuard = {
        ...state.voiceGuard,
        language: remoteVoice.language || state.voiceGuard.language,
        customPhrase: remoteVoice.customPhrase ?? state.voiceGuard.customPhrase,
        optInAiVerification: Boolean(remoteVoice.optInAiVerification),
      };
    }
    if (Object.keys(patch).length > 0) {
      commit(patch);
    }
  } catch {
    // Ignore transient hydration failures
  }

  // Register browser/PWA push token for worker alerts (or user notifications)
  if (activeRole === "worker" || activeRole === "user") {
    void registerWebPushDevice().catch(() => {});
  }
}

export async function loginWithCredentials(email: string, password: string, tryLive = true) {
  const session = await authService.signIn(email, password, { tryLive });
  commit({
    authSession: session,
    role: session.role,
    onboarded: true,
    screen: session.role === "user" ? "home" : session.role === "worker" ? "worker" : "admin",
    workerTab: session.role === "worker" ? "dashboard" : state.workerTab,
    profile:
      session.role === "user"
        ? {
            name: session.name,
            phone: state.profile?.phone || "+251 911 000 000",
            registered: state.profile?.registered ?? false,
            registeredAt: state.profile?.registeredAt,
          }
        : state.profile,
  });
  void hydrateLiveSessionData(session.role);
  return session;
}

export async function loginWithSeededAccount(email: string) {
  const session = await authService.signInSeeded(email);
  commit({
    authSession: session,
    role: session.role,
    onboarded: true,
    screen: session.role === "user" ? "home" : session.role === "worker" ? "worker" : "admin",
    workerTab: session.role === "worker" ? "dashboard" : state.workerTab,
    profile:
      session.role === "user"
        ? {
            name: session.name,
            phone: state.profile?.phone || "+251 911 000 000",
            registered: state.profile?.registered ?? false,
            registeredAt: state.profile?.registeredAt,
          }
        : state.profile,
  });
  void hydrateLiveSessionData(session.role);
  return session;
}

export async function signOutSession() {
  await authService.signOut();
  commit({
    authSession: null,
    role: "user",
    screen: "home",
  });
}

/* --- Lessons & Coach --- */
export function completeLesson(id: string) {
  if (!state.lessons.completedIds.includes(id)) {
    commit({ lessons: { completedIds: [...state.lessons.completedIds, id] } });
  }
}

export function addCoachMessage(msg: CoachMessage) {
  commit({ coachMessages: [...state.coachMessages, msg] });
}

/* --- Worker Actions --- */
export function acceptWorkerRequest(id: string) {
  commit({
    workerQueue: state.workerQueue.map((r) => (r.id === id ? { ...r, status: "accepted" as const } : r)),
    workerTab: "active",
  });
}

export function declineWorkerRequest(id: string) {
  commit({ workerQueue: state.workerQueue.map((r) => (r.id === id ? { ...r, status: "declined" as const } : r)) });
}

export function confirmArrival(id: string) {
  commit({ workerQueue: state.workerQueue.map((r) => (r.id === id ? { ...r, arrivedAt: Date.now() } : r)) });
}

export function submitCompletion(id: string, notes: string, outcome: string) {
  const target = state.workerQueue.find((r) => r.id === id);
  const nextPayouts =
    target && target.paymentStatus === "Reserved"
      ? [
          {
            id: `PAY-${Date.now().toString().slice(-4)}`,
            requestId: target.id,
            area: target.area,
            amount: 100,
            date: new Date().toISOString().slice(0, 10),
            status: "Reserved" as const,
          },
          ...state.workerPayouts,
        ]
      : state.workerPayouts;
  commit({
    workerQueue: state.workerQueue.map((r) =>
      r.id === id ? { ...r, status: "completed" as const, completionNotes: notes, completionOutcome: outcome } : r
    ),
    workerPayouts: nextPayouts,
    workerTab: "dashboard",
  });
}

export function safetyCancelWorkerRequest(id: string, reason: string) {
  commit({
    workerQueue: state.workerQueue.map((r) =>
      r.id === id ? { ...r, status: "safety_cancelled" as const, safetyCancelReason: reason } : r
    ),
    workerTab: "dashboard",
  });
}

export function setWorkerAvailable(v: boolean) {
  commit({ workerAvailable: v });
}

export function seedWorkerRequests() {
  const area = DEMO_ADDIS_AREAS[Math.floor(Math.random() * DEMO_ADDIS_AREAS.length)];
  const isReserved = Math.random() > 0.35;
  const seeded: WorkerRequest = {
    id: `REQ-${Math.floor(4100 + Math.random() * 800)}`,
    area: area.name,
    address: area.address,
    lat: area.lat,
    lng: area.lng,
    distanceKm: Number((0.8 + Math.random() * 2.5).toFixed(1)),
    paymentStatus: isReserved ? "Reserved" : "Not Reserved",
    reservedAmountEtb: isReserved ? 100 : 0,
    createdAt: Date.now(),
    status: "pending",
  };
  commit({ workerQueue: [seeded, ...state.workerQueue], workerTab: "incoming" });
}

/* --- Admin Actions --- */
export function approveWorker(id: string) {
  commit({
    adminWorkers: state.adminWorkers.map((w) =>
      w.id === id ? { ...w, status: "active" as const, verified: true, badgeLevel: "ID & Training Verified" } : w
    ),
  });
}

export function suspendWorker(id: string) {
  commit({
    adminWorkers: state.adminWorkers.map((w) =>
      w.id === id ? { ...w, status: "inactive" as const } : w
    ),
  });
}

export function approvePayment(id: string) {
  commit({ adminPayments: state.adminPayments.map((p) => (p.id === id ? { ...p, status: "approved" as const } : p)) });
}

export function rejectPayment(id: string) {
  commit({ adminPayments: state.adminPayments.map((p) => (p.id === id ? { ...p, status: "rejected" as const } : p)) });
}

export function allocateFund(amount: number, purpose: string) {
  commit({
    fundAllocations: [
      { id: `fa-${Date.now()}`, amount, purpose, date: new Date().toISOString().slice(0, 10) },
      ...state.fundAllocations,
    ],
  });
}

export function resolveAppeal(id: string, status: "second_review" | "resolved" | "rejected", note?: string) {
  commit({
    adminAppeals: state.adminAppeals.map((a) =>
      a.id === id ? { ...a, status, secondReviewNote: note ?? a.secondReviewNote } : a
    ),
  });
}

export function toggleWorkerStatus(id: string) {
  commit({
    adminWorkers: state.adminWorkers.map((w) =>
      w.id === id ? { ...w, status: w.status === "active" ? ("inactive" as const) : ("active" as const) } : w
    ),
  });
}

export function verifyAssistanceReview(
  id: string,
  verificationStatus: "approved" | "rejected" | "second_review",
  reviewNote?: string
) {
  commit({
    adminReviews: state.adminReviews.map((r) =>
      r.id === id ? { ...r, verificationStatus, reviewNote: reviewNote ?? r.reviewNote } : r
    ),
  });
}

function applyRouteSearchParams(searchStr: string) {
  const params = new URLSearchParams(searchStr);
  const roleParam = params.get("role");
  const action = params.get("action");
  const screenParam = params.get("screen");
  if (!roleParam && !action && !screenParam) return;

  if (roleParam === "worker" && action === "incoming") {
    commit({ role: "worker", workerTab: "incoming" });
    return;
  }

  if (action === "sos") {
    void triggerSOS("shortcut");
  } else if (action === "voice" || action === "voice-sos") {
    commit({ role: "user", onboarded: true, screen: "home", voiceGuard: { ...state.voiceGuard, armed: true } });
  } else if (action === "support" || screenParam === "support") {
    commit({ role: "user", onboarded: true, screen: "support" });
  } else if (screenParam === "learn" || action === "learn") {
    commit({ role: "user", onboarded: true, screen: "learn" });
  } else if (screenParam === "login" || action === "login") {
    commit({ role: "user", onboarded: true, screen: "login" });
  }
}

/* --- Deep links (?action=sos | voice | voice-sos | support, ?screen=support, ?role=worker&action=incoming) --- */
export function handleDeepLinkAction() {
  if (typeof window === "undefined") return;
  if (!window.location.search) return;
  const search = window.location.search;
  window.history.replaceState({}, "", window.location.pathname);
  applyRouteSearchParams(search);
}

/* --- Cross-tab, Online/Offline & Service Worker Sync --- */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key && Object.values(KEYS).includes(e.key)) {
      state = loadState();
      notify();
    }
  });

  window.addEventListener("online", () => {
    commit({ isBrowserOnline: true });
    void flushOfflineSOSQueue();
  });

  window.addEventListener("offline", () => {
    commit({ isBrowserOnline: false });
  });

  const handleSWEvent = (data: { type?: string; url?: string } | null) => {
    if (!data) return;
    if (data.type === "SOS_SYNC_FLUSH") {
      void flushOfflineSOSQueue();
    } else if (data.type === "NOTIFICATION_NAVIGATE" && data.url) {
      const idx = data.url.indexOf("?");
      if (idx !== -1) applyRouteSearchParams(data.url.slice(idx));
    }
  };

  if ("BroadcastChannel" in window) {
    try {
      const bc = new BroadcastChannel("alehulish-sw");
      bc.onmessage = (e) => handleSWEvent(e.data);
    } catch {
      // Ignore
    }
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (e) => handleSWEvent(e.data));
  }
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const getSnapshot = () => state;

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
export { state as store };
