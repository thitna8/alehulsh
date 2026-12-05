import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Send, ShieldAlert, ShieldCheck, ChevronLeft } from "lucide-react";
import { COACH_QA, COACH_DISCLAIMER } from "../../data/content";
import { addCoachMessage, setScreen, triggerSOS, useAppState } from "../../lib/store";
import { apiClient, isLiveApiEnabled } from "../../services/apiClient";
import type { CoachMessage } from "../../types";
import AppHeader from "../../components/AppHeader";
import { Avatar } from "../../components/kit";

function findOfflineAnswer(q: string): string {
  const lower = q.toLowerCase();
  const match = COACH_QA.find((qa) =>
    qa.question
      .toLowerCase()
      .split(" ")
      .some((w) => w.length > 4 && lower.includes(w))
  );
  return match
    ? match.answer
    : "Thank you for asking. I share educational safety guidance (focused on exits, awareness, and getting help). For urgent danger tap SOS or call 991; for confidential support visit the Support Hub.";
}

export default function CoachScreen() {
  const { coachMessages, settings, isBrowserOnline } = useAppState();
  const reduce = useReducedMotion();
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [urgentPrompt, setUrgentPrompt] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }, [coachMessages.length, typing, reduce]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    addCoachMessage({ id: `m-${Date.now()}`, role: "user", text: trimmed, timestamp: Date.now() });
    setInput("");
    setTyping(true);

    const online = isBrowserOnline && !settings.offline;
    if (online && isLiveApiEnabled()) {
      try {
        const res = await apiClient.post<{
          answer: string;
          immediateDanger?: boolean;
        }>("/api/coach/ask", { question: trimmed });
        setUrgentPrompt(Boolean(res.immediateDanger));
        addCoachMessage({
          id: `m-${Date.now() + 1}`,
          role: "coach",
          text: res.answer || findOfflineAnswer(trimmed),
          timestamp: Date.now(),
        });
        setTyping(false);
        return;
      } catch {
        // Fallback to local COACH_QA cleanly when offline or server unavailable
      }
    }

    window.setTimeout(() => {
      addCoachMessage({
        id: `m-${Date.now() + 1}`,
        role: "coach",
        text: findOfflineAnswer(trimmed),
        timestamp: Date.now(),
      });
      setTyping(false);
    }, 450);
  };

  const shownSuggestions = coachMessages.length === 0 ? COACH_QA.slice(0, 4) : [];

  return (
    <div className="flex min-h-[600px] flex-col bg-[#F8F9FA]">
      <AppHeader title="Safety Coach" subtitle="Educational guidance" />

      <div className="flex items-center justify-between border-b border-[#D9E2EC] bg-white px-4 py-2.5">
        <button
          type="button"
          onClick={() => setScreen("home")}
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#102A43] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" /> Home
        </button>
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#486581]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#1E7F74]" /> {COACH_DISCLAIMER}
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {coachMessages.length === 0 && (
          <div className="rounded-2xl border border-[#D9E2EC] bg-white p-4 text-[14px] leading-relaxed text-[#486581] shadow-xs">
            Hello — I&apos;m your educational Safety Coach. Ask a question or tap a topic below. I always prioritize escape and getting help first.
          </div>
        )}
        <AnimatePresence initial={false}>
          {coachMessages.map((m: CoachMessage) => (
            <motion.div
              key={m.id}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex gap-2 ${m.role === "user" ? "justify-end" : ""}`}
            >
              {m.role === "coach" && <Avatar name="Coach" size={32} />}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#102A43] text-white"
                    : "border border-[#D9E2EC] bg-white text-[#102A43]"
                }`}
              >
                {m.text}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {typing && (
          <div className="flex gap-2">
            <Avatar name="Coach" size={32} />
            <div className="rounded-2xl border border-[#D9E2EC] bg-white px-4 py-3 text-[12px] text-[#627D98]">
              Thinking…
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {shownSuggestions.length > 0 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-2">
          {shownSuggestions.map((qa) => (
            <button
              key={qa.question}
              type="button"
              onClick={() => void send(qa.question)}
              className="shrink-0 rounded-full border border-[#D9E2EC] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#102A43] hover:bg-[#EAF2FB]"
            >
              {qa.question}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="border-t border-[#D9E2EC] bg-white px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a safety question…"
            className="min-h-[44px] flex-1 rounded-xl border border-[#D9E2EC] bg-[#F8F9FA] px-4 text-[14px] text-[#102A43] placeholder:text-[#829AB1] focus:border-[#1E7F74] focus:outline-none"
            aria-label="Message to safety coach"
          />
          <button
            type="submit"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#102A43] text-white hover:bg-[#17365D]"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>

      {/* Direct SOS escalation bar */}
      <button
        type="button"
        onClick={() => void triggerSOS("manual")}
        className={`flex min-h-[48px] items-center justify-center gap-2 px-5 text-[14px] font-bold text-white ${
          urgentPrompt ? "animate-pulse bg-[#B42318]" : "bg-[#D92D20] hover:bg-[#B42318]"
        }`}
      >
        <ShieldAlert className="h-4 w-4" />
        {urgentPrompt ? "Urgent danger detected — Trigger SOS Now" : "Need immediate help? Trigger SOS"}
      </button>
    </div>
  );
}
