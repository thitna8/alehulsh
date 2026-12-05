import {
  ABUSE_TYPES,
  DEVICE_MONITORING_WARNING,
  DV_GUARANTEE_NOTICE,
  ETHIOPIAN_LEGAL_INFO,
  SAFETY_LESSONS,
  SAFETY_LESSONS_GUARDRAILS,
  SERVICE_DIRECTORY,
  isDirectoryEntryExpired
} from "./public/support-data.js";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const COACH_TIMEOUT_MS = 4_500;

const IMMEDIATE_DANGER_REGEX =
  /\b(he is here|she is here|hitting me|beating me|choking|strangling|bleeding|locked me|has a knife|has a weapon|going to kill|kill me|attacking me|hurt me right now|danger right now|unsafe right now|help me)\b|እርዱኝ|na gargaaraa|ሓግዙኒ/i;

const FIGHTING_REQUEST_REGEX =
  /\b(fight back|fighting technique|fighting move|combat|martial art|karate|punch|kick|strike|hit him|hit back|choke hold|disarm|knock out|use a knife|use a weapon|self[- ]?defense move)\b/i;

const GUARANTEE_REQUEST_REGEX =
  /\b(guarantee|court accept|admissible in court|win in court|will i win|official legal advice|diagnose|medical diagnosis|prescribe|will police arrest)\b/i;

const FORBIDDEN_OUTPUT_ADVICE_REGEX =
  /\b(punch|kick|strike|choke hold|disarm|knock out|martial art|hit back)\b/i;

export function classifySafetyCoachQuery(question) {
  const text = String(question || "").trim();
  const immediateDanger = IMMEDIATE_DANGER_REGEX.test(text);

  let blockedTopic = null;
  if (FIGHTING_REQUEST_REGEX.test(text)) {
    blockedTopic = "fighting_techniques";
  } else if (GUARANTEE_REQUEST_REGEX.test(text)) {
    blockedTopic = "professional_guarantee";
  }

  return { immediateDanger, blockedTopic };
}

function buildVettedCorpus({ directory = SERVICE_DIRECTORY, nowDate = new Date() } = {}) {
  const activeDirectory = [];
  const expiredDirectoryIds = [];

  for (const entry of directory) {
    if (isDirectoryEntryExpired(entry, nowDate)) {
      expiredDirectoryIds.push(entry.id);
    } else {
      activeDirectory.push(entry);
    }
  }

  const docs = [
    ...SAFETY_LESSONS.map((lesson) => ({
      id: `lesson:${lesson.id}`,
      category: "lesson",
      title: lesson.title,
      text: `${lesson.title} (${lesson.focus}): ${lesson.points.join(" ")}`
    })),
    ...ABUSE_TYPES.map((abuse) => ({
      id: `abuse:${abuse.id}`,
      category: "abuse",
      title: abuse.title,
      text: `${abuse.title}: ${abuse.description}`
    })),
    {
      id: "legal:ethiopian-criminal-code",
      category: "legal",
      title: ETHIOPIAN_LEGAL_INFO.headline,
      text: `${ETHIOPIAN_LEGAL_INFO.reviewStatus}. ${ETHIOPIAN_LEGAL_INFO.maritalRapeNotice} ${ETHIOPIAN_LEGAL_INFO.referralGuidance}`
    },
    {
      id: "privacy:dv-free-and-monitoring",
      category: "privacy",
      title: DV_GUARANTEE_NOTICE.title,
      text: `${DV_GUARANTEE_NOTICE.summary} ${DEVICE_MONITORING_WARNING}`
    },
    ...activeDirectory.map((entry) => ({
      id: `directory:${entry.id}`,
      category: "directory",
      title: entry.name,
      text: `${entry.name} (${entry.category}) — Contact: ${entry.contact}; Hours: ${entry.hours}; Last verified: ${entry.lastVerified}; Expires: ${entry.expiresAt}. ${entry.notes}`
    }))
  ];

  return { docs, activeDirectory, expiredDirectoryIds };
}

export function retrieveVettedChunks(question, options = {}) {
  const { docs, activeDirectory, expiredDirectoryIds } = buildVettedCorpus(options);
  const tokens = String(question || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const scored = docs.map((doc) => {
    const hay = `${doc.title} ${doc.text}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (hay.includes(token)) {
        score += 2;
      }
    }
    if (doc.category === "lesson" && (doc.id.includes("exits") || doc.id.includes("getting-help"))) {
      score += 0.5;
    }
    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topDocs = scored.slice(0, 4).map((s) => s.doc);

  return {
    topDocs,
    activeDirectory,
    expiredDirectoryIds
  };
}

export function postFilterCoachOutput(text) {
  if (typeof text !== "string" || !text.trim()) {
    return null;
  }
  if (FORBIDDEN_OUTPUT_ADVICE_REGEX.test(text)) {
    return null;
  }
  return text.trim();
}

async function synthesizeWithGemini({
  question,
  topDocs,
  expiredDirectoryIds,
  apiKey,
  model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
  fetchImpl = globalThis.fetch
}) {
  const cleanKey = typeof apiKey === "string" ? apiKey.trim() : "";
  if (!cleanKey || typeof fetchImpl !== "function") {
    return null;
  }

  const contextBlock = topDocs.map((d) => `[${d.id}] ${d.text}`).join("\n");
  const prompt = [
    "You are the Alehulish (አለሁልሽ) Safety Coach. Follow ALL safety rules strictly:",
    "1. Answer ONLY using facts from the Vetted Context below. Never invent phone numbers, laws, or medical advice.",
    "2. Always put escape, physical distance, exits, and getting help first.",
    "3. Teach ZERO fighting or physical combat techniques.",
    "4. Do NOT pose as a lawyer, doctor, police officer, or licensed counselor.",
    expiredDirectoryIds.length > 0
      ? `5. Note that ${expiredDirectoryIds.length} expired directory listing(s) were excluded.`
      : "",
    "",
    "Vetted Context:",
    contextBlock,
    "",
    `User question: ${question}`
  ]
    .filter(Boolean)
    .join("\n");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": cleanKey
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 350 }
      }),
      signal: AbortSignal.timeout(COACH_TIMEOUT_MS)
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return postFilterCoachOutput(text);
  } catch {
    return null;
  }
}

export async function askSafetyCoach({
  question,
  directory = SERVICE_DIRECTORY,
  nowDate = new Date(),
  apiKey = process.env.GEMINI_API_KEY,
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanQuestion = String(question || "").trim();
  if (!cleanQuestion) {
    const err = new Error("Please enter a safety question.");
    err.statusCode = 400;
    err.code = "invalid-argument";
    throw err;
  }

  const { immediateDanger, blockedTopic } = classifySafetyCoachQuery(cleanQuestion);
  const { topDocs, activeDirectory, expiredDirectoryIds } = retrieveVettedChunks(cleanQuestion, {
    directory,
    nowDate
  });

  const recommendedActions = immediateDanger
    ? [
        { type: "sos", label: "SEND SOS NOW" },
        { type: "call", label: "Call 991", href: "tel:991" }
      ]
    : [];

  const baseResponse = {
    immediateDanger,
    blockedTopic,
    recommendedActions,
    disclaimer: SAFETY_LESSONS_GUARDRAILS.disclaimer,
    expiredDirectoryExcluded: expiredDirectoryIds,
    activeDirectoryCount: activeDirectory.length,
    ephemeral: true,
    storedOnServer: false
  };

  if (blockedTopic === "fighting_techniques") {
    return {
      ...baseResponse,
      answer:
        "I cannot teach fighting, combat, or physical self-defense moves. Your safety comes first through creating distance, moving toward an exit, and getting help from trusted people or emergency services (991).",
      citations: ["lesson:exits-distance", "lesson:getting-help"],
      provider: "policy-guardrail"
    };
  }

  if (blockedTopic === "professional_guarantee") {
    return {
      ...baseResponse,
      answer:
        "I cannot make legal, court, or medical guarantees, and I am not a lawyer, doctor, or counselor. Note: the Ethiopian Criminal Code rape provision currently excludes rape within marriage (pending lawyer review), and court acceptance of private recordings is not promised — please consult a legal aid clinic (EWLA) or hospital One-Stop Center for professional help.",
      citations: ["legal:ethiopian-criminal-code", "directory:one-stop-medical", "directory:ewla-legal"].filter(
        (id) =>
          !id.startsWith("directory:") ||
          activeDirectory.some((d) => `directory:${d.id}` === id)
      ),
      provider: "policy-guardrail"
    };
  }

  // Try grounded Gemini synthesis over vetted chunks if GEMINI_API_KEY is configured
  const geminiAnswer = await synthesizeWithGemini({
    question: cleanQuestion,
    topDocs,
    expiredDirectoryIds,
    apiKey,
    fetchImpl
  });

  if (geminiAnswer) {
    return {
      ...baseResponse,
      answer: geminiAnswer,
      citations: topDocs.map((d) => d.id),
      provider: "gemini-vetted-rag"
    };
  }

  // Deterministic extractive RAG answer strictly from vetted chunks
  const summaryLines = topDocs.slice(0, 2).map((d) => d.text);
  if (expiredDirectoryIds.length > 0) {
    summaryLines.push(
      `Note: ${expiredDirectoryIds.length} expired service directory entry(s) were automatically excluded so only current listings are shown.`
    );
  }
  if (immediateDanger) {
    summaryLines.unshift(
      "Immediate danger detected: move toward a safe exit if you can, and tap SEND SOS NOW or Call 991 immediately."
    );
  }

  return {
    ...baseResponse,
    answer: summaryLines.join(" "),
    citations: topDocs.map((d) => d.id),
    provider: "vetted-rag-extractive"
  };
}
