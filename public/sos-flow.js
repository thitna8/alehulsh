// Temporary stand-in: only the wake-word matching the server imports.
export const MULTILINGUAL_WAKE_PHRASES = {
  en: ["help me"],
  am: ["እርዱኝ", "አለሁልሽ", "irdugn", "erdugn"],
  om: ["na gargaaraa", "na gargaari", "gargaarsa"],
  ti: ["ሓግዙኒ", "hagzuni", "hgizuni"]
};

const normalize = (text) =>
  String(text || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

export function matchMultilingualWakeWord(transcript, { language = "en", customPhrase = "" } = {}) {
  const heard = normalize(transcript);
  const has = (phrase) => Boolean(normalize(phrase)) && heard.includes(normalize(phrase));
  if (heard && has(customPhrase)) {
    return { matched: true, matchedPhrase: customPhrase, matchedLanguage: language, source: "custom_phrase" };
  }
  for (const lang of [language, ...Object.keys(MULTILINGUAL_WAKE_PHRASES)]) {
    const phrase = (MULTILINGUAL_WAKE_PHRASES[lang] || []).find(has);
    if (heard && phrase) {
      return { matched: true, matchedPhrase: phrase, matchedLanguage: lang, source: "wake_word" };
    }
  }
  return { matched: false, matchedPhrase: null, matchedLanguage: null, source: null };
}
