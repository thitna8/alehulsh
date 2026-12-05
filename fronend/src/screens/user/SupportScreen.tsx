import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight,
  Phone,
  ShieldCheck,
  Scale,
  Stethoscope,
  HeartHandshake,
  Lock,
  FileText,
  Trash2,
  AlertTriangle,
  Plus,
  Mic,
  Square,
} from "lucide-react";
import { EMERGENCY_PHONE } from "../../constants";
import {
  ABUSE_TYPES,
  DEVICE_MONITORING_WARNING,
  DV_GUARANTEE_NOTICE,
  PRIVATE_RECORDING_DISCLAIMER,
  SERVICE_DIRECTORY,
  SUPPORT_CATEGORIES,
  isDirectoryEntryExpired,
} from "../../data/content";
import { addPrivateNote, removePrivateNote, triggerSOS, useAppState } from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import { Button, Card, Input, SectionTitle } from "../../components/kit";

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  dv: <ShieldCheck className="h-5 w-5 text-[#1E7F74]" />,
  healthcare: <Stethoscope className="h-5 w-5 text-[#102A43]" />,
  legal: <Scale className="h-5 w-5 text-[#102A43]" />,
  psychosocial: <HeartHandshake className="h-5 w-5 text-[#239B68]" />,
  hotlines: <Phone className="h-5 w-5 text-[#D92D20]" />,
  confidential: <Lock className="h-5 w-5 text-[#1E7F74]" />,
};

interface LocalAudioEntry {
  id: string;
  label: string;
  createdAt: string;
  url: string;
}

export default function SupportScreen() {
  const { privateNotes } = useAppState();
  const reduce = useReducedMotion();
  const [openId, setOpenId] = useState<string | null>("dv");
  const [abuseOpen, setAbuseOpen] = useState(false);
  const [noteLabel, setNoteLabel] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [audioLogs, setAudioLogs] = useState<LocalAudioEntry[]>([]);
  const [recording, setRecording] = useState(false);
  const [audioStatus, setAudioStatus] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const saveNote = () => {
    if (!noteBody.trim()) return;
    addPrivateNote(noteLabel || "Private Incident Note", noteBody);
    setNoteLabel("");
    setNoteBody("");
  };

  const toggleRecording = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setAudioStatus("Audio recording is unavailable in this browser — use Private Notes above.");
      return;
    }
    try {
      setAudioStatus("");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: BlobPart[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const url = URL.createObjectURL(blob);
        setAudioLogs((prev) => [
          {
            id: `aud-${Date.now()}`,
            label: `Private Voice Log #${prev.length + 1}`,
            createdAt: new Date().toISOString(),
            url,
          },
          ...prev,
        ]);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setAudioStatus("Microphone access declined — use Private Notes above.");
    }
  };

  const deleteAudioLog = (id: string) => {
    setAudioLogs((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((a) => a.id !== id);
    });
  };

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Support Hub" subtitle="100% free & offline-ready" />

      <div className="flex flex-col gap-5 px-4 py-5 sm:px-5">
        {/* Guarantee Notice: Zero automatic alerts */}
        <Card className="border-[#1E7F74]/30 bg-[#E6F4F1]">
          <p className="flex items-center gap-2 text-[14px] font-bold text-[#102A43]">
            <Lock className="h-4 w-4 text-[#1E7F74]" /> {DV_GUARANTEE_NOTICE.title}
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[#486581]">{DV_GUARANTEE_NOTICE.summary}</p>
        </Card>

        {/* Expandable Support Categories (DV, Healthcare, Psychosocial, Ethiopian Legal, Confidentiality) */}
        <section className="space-y-2.5">
          <SectionTitle kicker="Confidential Guidance" title="Support Topics" />
          {SUPPORT_CATEGORIES.map((cat) => {
            const open = openId === cat.id;
            return (
              <Card key={cat.id} className="overflow-hidden !p-0">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : cat.id)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                  aria-expanded={open}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EAF2FB]">
                    {CATEGORY_ICONS[cat.id]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-[#102A43]">{cat.title}</span>
                    <span className="block truncate text-[12px] text-[#486581]">{cat.description}</span>
                  </span>
                  <ChevronRight className={`h-4 w-4 shrink-0 text-[#627D98] transition-transform ${open ? "rotate-90" : ""}`} />
                </button>

                <AnimatePresence>
                  {open && (
                    <motion.div
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      className="overflow-hidden border-t border-[#E4E7EC]"
                    >
                      <div className="space-y-3 px-4 py-4">
                        {cat.items.map((item, i) => (
                          <div key={i}>
                            <p className="text-[13px] font-bold text-[#102A43]">{item.title}</p>
                            <p className="mt-0.5 text-[13px] leading-relaxed text-[#486581]">{item.content}</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            );
          })}
        </section>

        {/* Recognizing Abuse Types */}
        <Card className="overflow-hidden !p-0">
          <button
            type="button"
            onClick={() => setAbuseOpen(!abuseOpen)}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left"
            aria-expanded={abuseOpen}
          >
            <div>
              <p className="text-[15px] font-semibold text-[#102A43]">Recognizing Forms of Abuse</p>
              <p className="text-[12px] text-[#486581]">7 patterns including economic &amp; tech-based abuse</p>
            </div>
            <ChevronRight className={`h-4 w-4 text-[#627D98] transition-transform ${abuseOpen ? "rotate-90" : ""}`} />
          </button>
          {abuseOpen && (
            <div className="space-y-2.5 border-t border-[#E4E7EC] px-4 py-4">
              {ABUSE_TYPES.map((t) => (
                <div key={t.id} className="rounded-xl bg-[#F8F9FA] p-3">
                  <p className="text-[13px] font-bold text-[#102A43]">{t.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-[#486581]">{t.description}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Service Directory */}
        <section className="space-y-2.5">
          <SectionTitle kicker="Ethiopia Directory" title="Emergency & Referral Services" />
          {SERVICE_DIRECTORY.map((entry) => {
            const expired = isDirectoryEntryExpired(entry);
            return (
              <Card key={entry.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E7F74]">{entry.category}</p>
                    <p className="text-[14px] font-bold text-[#102A43]">{entry.name}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#EAF2FB] px-2 py-0.5 text-[11px] font-semibold text-[#102A43]">
                    {entry.hours}
                  </span>
                </div>
                <p className="text-[13px] font-medium text-[#102A43]">{entry.contact}</p>
                <p className="text-[12px] leading-relaxed text-[#486581]">{entry.notes}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-[#627D98]">
                    Verified: {entry.lastVerified}{expired ? " (Needs re-verification)" : ""}
                  </span>
                  {entry.tel && (
                    <a
                      href={entry.tel}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D92D20] px-3 text-[12px] font-semibold text-white hover:bg-[#B42318]"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call {EMERGENCY_PHONE}
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </section>

        {/* Private Notes & Local Audio Log (On-Device Only, Zero Auto-Alerts) */}
        <section className="space-y-2.5">
          <SectionTitle kicker="On-Device Only" title="Private Safety Notes & Audio Log" />
          <Card className="space-y-3">
            <p className="text-[12px] leading-relaxed text-[#486581]">{PRIVATE_RECORDING_DISCLAIMER}</p>
            <Input
              label="Note Title"
              value={noteLabel}
              onChange={(e) => setNoteLabel(e.target.value)}
              placeholder="e.g. Date & details"
            />
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold text-[#102A43]">Private Details</span>
              <textarea
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write calmly here. Nothing is uploaded or shared automatically."
                className="w-full rounded-xl border border-[#D9E2EC] bg-white p-3 text-[14px] text-[#102A43] placeholder:text-[#829AB1] focus:border-[#1E7F74] focus:outline-none"
              />
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="secondary" full onClick={saveNote} disabled={!noteBody.trim()}>
                <Plus className="h-4 w-4" /> Save Private Note
              </Button>
              <Button
                variant={recording ? "emergency" : "outline"}
                full
                onClick={() => void toggleRecording()}
              >
                {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {recording ? "Stop Audio Log" : "Record Local Audio"}
              </Button>
            </div>
            {audioStatus && <p className="text-[12px] text-[#B45309]">{audioStatus}</p>}

            {audioLogs.length > 0 && (
              <ul className="space-y-2 border-t border-[#E4E7EC] pt-3">
                {audioLogs.map((a) => (
                  <li key={a.id} className="space-y-2 rounded-xl bg-[#F8F9FA] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-bold text-[#102A43]">{a.label}</p>
                      <button
                        type="button"
                        onClick={() => deleteAudioLog(a.id)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-[#627D98] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                        aria-label={`Delete ${a.label}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <audio controls src={a.url} className="w-full h-9" />
                    <p className="text-[11px] text-[#829AB1]">
                      {new Date(a.createdAt).toLocaleString()} · Stored in local session only
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {privateNotes.length > 0 && (
              <ul className="space-y-2 border-t border-[#E4E7EC] pt-3">
                {privateNotes.map((n) => (
                  <li key={n.id} className="flex items-start justify-between gap-2 rounded-xl bg-[#F8F9FA] p-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[13px] font-bold text-[#102A43]">
                        <FileText className="h-3.5 w-3.5 text-[#1E7F74]" /> {n.label}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-[13px] text-[#486581]">{n.content}</p>
                      <p className="mt-1 text-[11px] text-[#829AB1]">
                        {new Date(n.createdAt).toLocaleString()} · Device only
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removePrivateNote(n.id)}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#627D98] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                      aria-label={`Delete ${n.label}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        {/* Device Monitoring Warning */}
        <div className="flex items-start gap-2 rounded-xl border border-[#F0D9A8] bg-[#FBF3DF]/70 px-3.5 py-2.5 text-[12px] leading-relaxed text-[#486581]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <span>{DEVICE_MONITORING_WARNING}</span>
        </div>

        {/* Always-wired emergency actions */}
        <div className="grid gap-2">
          <Button variant="emergency" full onClick={() => void triggerSOS("manual")}>
            <ShieldCheck className="h-4 w-4" /> Send an SOS Now
          </Button>
          <a
            href={`tel:${EMERGENCY_PHONE}`}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#D9E2EC] bg-white px-5 text-[15px] font-semibold text-[#102A43] hover:bg-[#EAF2FB]"
          >
            <Phone className="h-4 w-4 text-[#D92D20]" /> Call Emergency Services ({EMERGENCY_PHONE})
          </a>
        </div>
      </div>
    </div>
  );
}
