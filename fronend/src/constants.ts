import type { PlanType, Screen, WorkerTab } from "./types";

export const BRAND = {
  name: "Alehulish",
  amharic: "አለሁልሽ",
  tagline: "Safe. Supported. Strong.",
  city: "Addis Ababa",
};

export const PALETTE = {
  primary: "#102A43",
  navy: "#17365D",
  deepNavy: "#102A43",
  secondary: "#1E7F74",
  tealLight: "#2A9D8F",
  lightBlue: "#EAF2FB",
  tealSurface: "#E6F4F1",
  canvas: "#F8F9FA",
  white: "#FFFFFF",
  ink: "#102A43",
  success: "#239B68",
  emergency: "#D92D20",
  warning: "#B45309",
  border: "#D9E2EC",
};

export const PRICES: Record<PlanType, { amount: number; label: string }> = {
  none: { amount: 0, label: "Free" },
  monthly: { amount: 10, label: "10 ETB / month" },
  quarterly: { amount: 30, label: "30 ETB / quarter" },
};

export const REGISTRATION_FEE = 20;
export const WORKER_RESERVATION_ETB = 100;

export const NAV_ITEMS: Array<{ screen: Screen; labelKey: "tabHome" | "tabContacts" | "tabSupport" | "tabLearn" | "tabAccount"; fallback: string }> = [
  { screen: "home", labelKey: "tabHome", fallback: "Home" },
  { screen: "contacts", labelKey: "tabContacts", fallback: "Contacts" },
  { screen: "support", labelKey: "tabSupport", fallback: "Support" },
  { screen: "learn", labelKey: "tabLearn", fallback: "Learn" },
  { screen: "account", labelKey: "tabAccount", fallback: "Account" },
];

export const WORKER_NAV_ITEMS: Array<{ tab: WorkerTab; label: string }> = [
  { tab: "dashboard", label: "Dashboard" },
  { tab: "incoming", label: "Incoming" },
  { tab: "active", label: "Active" },
  { tab: "earnings", label: "Earnings" },
];

export const SEARCH_TIMEOUT_MS = 45_000;
export const OFFER_WINDOW_MS = 10_000;
export const ACCEPT_DELAY_MS = 4_500;
export const VOICE_COUNTDOWN_MS = 5_000;
export const EMERGENCY_PHONE = "991";
