import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, CheckCircle2, BookOpen, Lightbulb } from "lucide-react";
import { LESSON_CATEGORIES } from "../../data/content";
import { completeLesson, useAppState } from "../../lib/store";
import AppHeader from "../../components/AppHeader";
import { Button, Card, ProgressRing } from "../../components/kit";

export default function LearnScreen() {
  const { lessons } = useAppState();
  const reduce = useReducedMotion();
  const [openLesson, setOpenLesson] = useState<{ catId: string; lessonId: string } | null>(null);

  const allLessons = LESSON_CATEGORIES.flatMap((c) => c.lessons.map((l) => ({ ...l, catId: c.id })));
  const total = allLessons.length;
  const done = lessons.completedIds.length;
  const current = openLesson ? allLessons.find((l) => l.id === openLesson.lessonId) : null;

  if (current) {
    const isCompleted = lessons.completedIds.includes(current.id);
    return (
      <div className="flex flex-col bg-white">
        <AppHeader title="Safety Lesson" subtitle="Offline-ready reading" />
        <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
          <button
            type="button"
            onClick={() => setOpenLesson(null)}
            className="inline-flex items-center gap-1 self-start text-[14px] font-semibold text-[#102A43] hover:underline"
          >
            <ChevronLeft className="h-4 w-4" /> All lessons
          </button>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#1E7F74]">Safety Lesson</p>
            <h1 className="mt-1 font-display text-[21px] font-bold leading-snug text-[#102A43]">{current.title}</h1>
          </div>

          <div className="space-y-3.5">
            {current.body.map((para, i) => (
              <p key={i} className="text-[15px] leading-relaxed text-[#102A43]">{para}</p>
            ))}
          </div>

          <Card className="border-[#C5DCF5] bg-[#EAF2FB]">
            <p className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-[#102A43]">
              <Lightbulb className="h-4 w-4 text-[#1E7F74]" /> Key Takeaways
            </p>
            <ul className="mt-2 space-y-1.5">
              {current.tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2 text-[14px] text-[#102A43]">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1E7F74]" />
                  {tip}
                </li>
              ))}
            </ul>
          </Card>

          <Button
            full
            variant={isCompleted ? "outline" : "secondary"}
            disabled={isCompleted}
            onClick={() => completeLesson(current.id)}
          >
            <CheckCircle2 className="h-4 w-4" />
            {isCompleted ? "Lesson Completed" : "Mark as Complete"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col bg-[#F8F9FA]">
      <AppHeader title="Learn" subtitle="Free safety education · Works offline" />

      <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
        <Card className="flex items-center gap-4">
          <ProgressRing value={total ? done / total : 0} size={72} stroke={7} color="#1E7F74">
            <span className="font-display text-[15px] font-bold text-[#102A43]">{done}/{total}</span>
          </ProgressRing>
          <div>
            <p className="text-[15px] font-bold text-[#102A43]">Your Learning Progress</p>
            <p className="text-[13px] text-[#486581]">
              {done === 0
                ? "Start any lesson — always free, even offline."
                : done === total
                ? "All safety lessons completed."
                : `${total - done} lessons remaining.`}
            </p>
          </div>
        </Card>

        <div className="grid gap-3">
          {LESSON_CATEGORIES.map((cat) => {
            const catDone = cat.lessons.filter((l) => lessons.completedIds.includes(l.id)).length;
            return (
              <Card key={cat.id} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#1E7F74]" />
                  <h2 className="font-display text-[15px] font-bold text-[#102A43]">{cat.title}</h2>
                </div>
                <p className="text-[13px] leading-relaxed text-[#486581]">{cat.description}</p>
                <div className="flex flex-col gap-1 pt-1">
                  {cat.lessons.map((l) => {
                    const isDone = lessons.completedIds.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setOpenLesson({ catId: cat.id, lessonId: l.id })}
                        className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-left text-[14px] hover:bg-[#EAF2FB]"
                      >
                        <CheckCircle2 className={`h-4 w-4 shrink-0 ${isDone ? "text-[#239B68]" : "text-[#CBD2D9]"}`} />
                        <span className={isDone ? "text-[#486581]" : "font-medium text-[#102A43]"}>{l.title}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#EAF2FB]">
                  <motion.div
                    className="h-full rounded-full bg-[#1E7F74]"
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${(catDone / cat.lessons.length) * 100}%` }}
                    transition={{ duration: 0.45 }}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
