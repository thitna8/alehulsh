import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { BRAND } from "../../constants";
import { setOnboarded, setQuickExit } from "../../lib/store";
import { BrandMark, Button } from "../../components/kit";
import {
  IllustrationLearnSupport,
  IllustrationShield,
  IllustrationTrustedCircle,
} from "../../components/Illustrations";

const STEPS = [
  {
    illustration: <IllustrationShield size={124} />,
    title: "One tap for help",
    body: "When you feel unsafe, tap SOS or arm Voice Guard. It is always free — no subscription required.",
  },
  {
    illustration: <IllustrationTrustedCircle size={124} />,
    title: "People you trust",
    body: "Add trusted contacts for 1-tap calling and emergency alerts. You control who is in your circle.",
  },
  {
    illustration: <IllustrationLearnSupport size={124} />,
    title: "Private support & lessons",
    body: "Offline-ready safety lessons, Ethiopian support directory, and private notes that never send automatic alerts.",
  },
];

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const reduce = useReducedMotion();
  const isLast = step === STEPS.length - 1;

  return (
    <div className="flex min-h-full flex-col bg-white px-5 py-6 pt-safe pb-safe">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark size={32} />
          <div>
            <p className="font-display text-[16px] font-bold text-[#102A43]">{BRAND.name}</p>
            <p className="text-[12px] text-[#486581]">{BRAND.amharic}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setQuickExit(true)}
          className="rounded-lg bg-[#102A43] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#17365D]"
        >
          Quick Exit
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -24 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col items-center"
          >
            <div className="mb-6">{STEPS[step].illustration}</div>
            <h1 className="font-display text-[22px] font-bold text-[#102A43]">{STEPS[step].title}</h1>
            <p className="mt-3 max-w-[290px] text-[15px] leading-relaxed text-[#486581]">{STEPS[step].body}</p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-8 flex gap-2">
          {STEPS.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setStep(i)}
              className={`h-2 rounded-full transition-all ${
                i === step ? "w-6 bg-[#102A43]" : "w-2 bg-[#D9E2EC]"
              }`}
              aria-label={`Go to step ${i + 1}`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {step > 0 && (
          <Button variant="ghost" onClick={() => setStep(step - 1)} aria-label="Previous step">
            <ChevronLeft className="h-5 w-5" />
          </Button>
        )}
        {isLast ? (
          <Button full onClick={setOnboarded}>
            Get Started
          </Button>
        ) : (
          <Button full onClick={() => setStep(step + 1)}>
            Next <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>
      {!isLast && (
        <button
          type="button"
          onClick={setOnboarded}
          className="mt-3 text-center text-[13px] font-medium text-[#627D98] hover:text-[#102A43]"
        >
          Skip for now
        </button>
      )}
      <p className="mt-4 text-center text-[12px] text-[#829AB1]">
        {BRAND.tagline} · Privacy-first safety companion
      </p>
    </div>
  );
}
