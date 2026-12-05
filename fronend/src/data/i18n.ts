import type { Language } from "../types";

export const LABELS = {
  en: {
    tabHome: "Home",
    tabContacts: "Contacts",
    tabSupport: "Support",
    tabLearn: "Learn",
    tabAccount: "Account",
    lockBtn: "Lock",
    quickExitBtn: "Quick Exit",
    langToggle: "አማርኛ",
    sosTitle: "Emergency SOS",
    sosFreeLabel: "SOS is always free — no subscription required.",
    sendSosBtn: "SOS",
    callBtn: "Call 991",
    cancelSosBtn: "Cancel Request",
    resetSosBtn: "Back to Home",
    voiceTitle: "Voice Guard",
    turnOnMic: "Arm Voice Guard",
    turnOffMic: "Disarm",
    simulateVoice: "Test Phrase",
    greeting: "Hello",
    nearbySimLabel: "Simulated demo availability",
  },
  am: {
    tabHome: "መነሻ",
    tabContacts: "ተጠሪዎች",
    tabSupport: "ድጋፍ",
    tabLearn: "ትምህርት",
    tabAccount: "መለያ",
    lockBtn: "ቆልፍ",
    quickExitBtn: "ፈጣን መውጫ",
    langToggle: "EN",
    sosTitle: "የአደጋ ጊዜ ጥሪ (SOS)",
    sosFreeLabel: "SOS ሁልጊዜ ነጻ ነው — ምንም ክፍያ አያስፈልግም።",
    sendSosBtn: "SOS",
    callBtn: "991 ይደውሉ",
    cancelSosBtn: "ጥያቄ ሰርዝ",
    resetSosBtn: "ወደ መነሻ ተመለስ",
    voiceTitle: "የድምፅ ጥበቃ",
    turnOnMic: "ድምፅ አንቃ",
    turnOffMic: "አቁም",
    simulateVoice: "ቃል ሞክር",
    greeting: "ሰላም",
    nearbySimLabel: "የማሳያ (Demo) ዝግጁነት",
  },
} as const;

export function getLabels(lang: Language = "en") {
  return LABELS[lang] || LABELS.en;
}
