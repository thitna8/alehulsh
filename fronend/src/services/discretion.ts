/** Discretion & Privacy Controller (TypeScript port of public/discretion.js) */
import type { PrivateNote } from "../types";
import { readJSON, storage, writeJSON } from "./storage";

export const DISCRETION_KEYS = {
  PIN: "alehulish_app_lock_pin",
  LOCKED: "alehulish_app_locked",
  NEUTRAL_NOTIF: "alehulish_neutral_notifications",
  NOTES: "alehulish_private_notes",
  LOCATION_CONSENT: "alehulish_location_consent",
} as const;

export function setAppPin(pin: string): boolean {
  const clean = String(pin || "").trim();
  if (!/^\d{4,12}$/.test(clean)) {
    throw new Error("App Lock PIN must be 4 to 12 digits.");
  }
  storage.setItem(DISCRETION_KEYS.PIN, clean);
  storage.setItem(DISCRETION_KEYS.LOCKED, "false");
  return true;
}

export function hasAppPin(): boolean {
  return Boolean(storage.getItem(DISCRETION_KEYS.PIN));
}

export function isAppLocked(): boolean {
  return hasAppPin() && storage.getItem(DISCRETION_KEYS.LOCKED) === "true";
}

export function lockWithPin(): boolean {
  if (!hasAppPin()) {
    throw new Error("Set a 4–12 digit PIN before locking the app.");
  }
  storage.setItem(DISCRETION_KEYS.LOCKED, "true");
  return true;
}

export function unlockWithPin(pin: string): boolean {
  const saved = storage.getItem(DISCRETION_KEYS.PIN);
  if (!saved) return true;
  if (String(pin || "").trim() !== saved) return false;
  storage.setItem(DISCRETION_KEYS.LOCKED, "false");
  return true;
}

export function removeAppPin(): void {
  storage.removeItem(DISCRETION_KEYS.PIN);
  storage.removeItem(DISCRETION_KEYS.LOCKED);
}

export function getNeutralNotifications(): boolean {
  const raw = storage.getItem(DISCRETION_KEYS.NEUTRAL_NOTIF);
  return raw === null ? true : raw === "true";
}

export function setNeutralNotificationsPref(enabled: boolean): boolean {
  storage.setItem(DISCRETION_KEYS.NEUTRAL_NOTIF, enabled ? "true" : "false");
  return enabled;
}

export function formatNotificationPreview(
  neutral: boolean,
  kind: "checkin" | "lesson" = "checkin"
): { title: string; body: string } {
  if (neutral) {
    return {
      title: "Daily Reminder",
      body: kind === "lesson" ? "Scheduled reading update is ready." : "Check your evening calendar note.",
    };
  }
  return {
    title: "Alehulish Safety",
    body: kind === "lesson" ? "New safety lesson ready." : "Check your safety status.",
  };
}

export function getStoredLocationConsent(): boolean {
  return storage.getItem(DISCRETION_KEYS.LOCATION_CONSENT) === "true";
}

export function setStoredLocationConsent(accepted: boolean): boolean {
  if (accepted) {
    storage.setItem(DISCRETION_KEYS.LOCATION_CONSENT, "true");
  } else {
    storage.removeItem(DISCRETION_KEYS.LOCATION_CONSENT);
  }
  return accepted;
}

export function loadPrivateNotes(): PrivateNote[] {
  const parsed = readJSON<PrivateNote[]>(DISCRETION_KEYS.NOTES, []);
  return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.id === "string") : [];
}

export function savePrivateNotes(notes: PrivateNote[]): void {
  if (notes.length === 0) {
    storage.removeItem(DISCRETION_KEYS.NOTES);
  } else {
    writeJSON(DISCRETION_KEYS.NOTES, notes);
  }
}

export function clearDiscretionStorage(): void {
  Object.values(DISCRETION_KEYS).forEach((k) => storage.removeItem(k));
}

export const DEFAULT_APP_TITLE = "Alehulish — Safe. Supported. Strong.";
export const DISCREET_APP_TITLE = "Daily Notes & Weather";
export const DEFAULT_THEME_COLOR = "#17365D";
export const DISCREET_THEME_COLOR = "#F7F9FC";
export const DISCREET_PWA_ICON_LIMITATION =
  "Note: Discreet Mode updates the active browser tab title and status bar theme color while open, but installed home-screen icons and app names set in manifest.webmanifest remain fixed by your OS after installation.";

export function syncDiscreetDocumentMetadata(discreet: boolean): void {
  if (typeof document === "undefined") return;
  document.title = discreet ? DISCREET_APP_TITLE : DEFAULT_APP_TITLE;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", discreet ? DISCREET_THEME_COLOR : DEFAULT_THEME_COLOR);
  }
}
