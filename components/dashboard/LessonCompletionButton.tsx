"use client";

import React, { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { completeLessonAction } from "@/lib/actions/student-progress";

interface LessonCompletionButtonProps {
  lessonId: string;
  initialCompleted: boolean;
  isArabic: boolean;
}

export function LessonCompletionButton({
  lessonId,
  initialCompleted,
  isArabic,
}: LessonCompletionButtonProps) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleComplete = () => {
    if (isPending || completed) return;
    setError(null);

    startTransition(async () => {
      const res = await completeLessonAction(lessonId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCompleted(true);
    });
  };

  return (
    <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
      <button
        type="button"
        onClick={handleComplete}
        disabled={isPending || completed}
        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:cursor-default ${
          completed
            ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
            : "bg-primary hover:bg-[#28b885] text-[#0B101B] shadow-[0_0_16px_rgba(46,206,149,0.25)] active:scale-95"
        }`}
      >
        {isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <CheckCircle2 className="w-4 h-4" />
        )}
        <span>
          {completed
            ? isArabic
              ? "تم إكمال الدرس"
              : "Lesson Completed"
            : isArabic
            ? "تحديد الدرس كمكتمل"
            : "Mark Lesson Complete"}
        </span>
      </button>
      {error && <p className="text-[11px] text-red-400">{error}</p>}
    </div>
  );
}
