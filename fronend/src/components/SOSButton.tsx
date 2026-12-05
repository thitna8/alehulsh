import { motion, useReducedMotion } from "framer-motion";
import { ShieldAlert } from "lucide-react";

interface SOSButtonProps {
  onTrigger: () => void;
  offline?: boolean;
  label?: string;
  freeLabel?: string;
}

export default function SOSButton({
  onTrigger,
  offline = false,
  label = "SOS",
  freeLabel = "SOS is always free — no subscription required.",
}: SOSButtonProps) {
  const reduce = useReducedMotion();

  return (
    <div className="flex flex-col items-center rounded-2xl border border-[#D9E2EC] bg-white px-5 py-6 text-center shadow-[0_1px_2px_rgba(16,42,67,0.05)]">
      <div className="relative grid place-items-center py-2">
        {!reduce && (
          <>
            <motion.span
              className="absolute h-36 w-36 rounded-full bg-[#D92D20]/10"
              animate={{ scale: [1, 1.45], opacity: [0.45, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
            />
            <motion.span
              className="absolute h-36 w-36 rounded-full bg-[#D92D20]/10"
              animate={{ scale: [1, 1.45], opacity: [0.45, 0] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut", delay: 0.8 }}
            />
          </>
        )}
        <button
          type="button"
          onClick={onTrigger}
          className="relative z-10 flex h-32 w-32 flex-col items-center justify-center gap-1 rounded-full bg-[#D92D20] text-white shadow-lg ring-4 ring-[#D92D20]/15 transition-transform hover:scale-[1.03] active:scale-95 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#D92D20]/40"
          aria-label="Emergency SOS — tap for immediate assistance"
        >
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          <span className="font-display text-[20px] font-extrabold tracking-wider">{label}</span>
        </button>
      </div>

      <p className="mt-3 text-[14px] font-semibold text-[#102A43]">
        {offline ? "Offline mode — SOS queues locally & shows 991 fallback" : "Tap once for immediate assistance"}
      </p>
      <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#E6F4F1] px-3 py-1 text-[12px] font-semibold text-[#1E7F74]">
        {freeLabel}
      </p>
    </div>
  );
}
