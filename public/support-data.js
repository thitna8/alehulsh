// Temporary stand-in until the team's real public/support-data.js is pushed.
// No phone numbers, services or legal details: none have been verified.

export const SAFETY_LESSONS = [
  { id: "exits", title: "Notice ways out", focus: "Awareness", points: ["Notice exits and places with other people.", "Move toward safety if you can do so safely."] },
  { id: "getting-help", title: "Ask for help", focus: "Getting help", points: ["If it is safe, speak loudly and clearly.", "Ask a specific person for help, or contact someone you trust."] }
];

export const SAFETY_LESSONS_GUARDRAILS = {
  disclaimer: "General safety information only. Not yet reviewed by an expert. It cannot guarantee your safety."
};

export const ABUSE_TYPES = [
  { id: "emotional", title: "Emotional abuse", description: "Threats, insults, monitoring or isolation." },
  { id: "physical", title: "Physical violence", description: "Hitting, pushing or other physical harm." },
  { id: "sexual", title: "Sexual violence", description: "Any sexual act without consent." },
  { id: "economic", title: "Economic abuse", description: "Controlling money or stopping someone from working." }
];

export const ETHIOPIAN_LEGAL_INFO = {
  headline: "Legal information",
  reviewStatus: "Not yet reviewed by a legal expert.",
  maritalRapeNotice: "",
  referralGuidance: "Please ask a qualified legal aid provider."
};

export const DV_GUARANTEE_NOTICE = {
  title: "Violence support is free",
  summary: "Emergency and violence support information never depends on payment."
};

export const DEVICE_MONITORING_WARNING = "Someone with access to your phone may see your activity.";

export const SERVICE_DIRECTORY = [];

export function isDirectoryEntryExpired(entry, nowDate = new Date()) {
  return !entry?.expiresAt || new Date(entry.expiresAt) < nowDate;
}
