"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Layers,
  ChevronDown,
  BookOpen,
  Lock,
  AlertCircle,
} from "lucide-react";
import { CourseSection, LessonPublicMeta } from "@/types";

interface CourseCurriculumProps {
  sections: CourseSection[];
  lessons: LessonPublicMeta[];
}

export default function CourseCurriculum({
  sections,
  lessons,
}: CourseCurriculumProps) {
  // Group lessons by section_id
  const lessonsBySection = new Map<string, LessonPublicMeta[]>();
  const unassignedLessons: LessonPublicMeta[] = [];

  lessons.forEach((lesson) => {
    if (lesson.section_id) {
      const existing = lessonsBySection.get(lesson.section_id) || [];
      existing.push(lesson);
      lessonsBySection.set(lesson.section_id, existing);
    } else {
      unassignedLessons.push(lesson);
    }
  });

  // Prepare normalized display sections
  interface DisplaySection {
    id: string;
    title: string;
    description?: string | null;
    lessons: LessonPublicMeta[];
  }

  const displaySections: DisplaySection[] = [];

  if (sections && sections.length > 0) {
    // Sort sections by position
    const sorted = [...sections].sort((a, b) => a.position - b.position);
    sorted.forEach((sec) => {
      const secLessons = (lessonsBySection.get(sec.id) || []).sort(
        (a, b) => a.lesson_number - b.lesson_number
      );
      displaySections.push({
        id: sec.id,
        title: sec.title,
        description: sec.description,
        lessons: secLessons,
      });
    });

    // If there are unassigned lessons, add them under an extra section
    if (unassignedLessons.length > 0) {
      displaySections.push({
        id: "unassigned",
        title: "حصص ودروس إضافية",
        description: "محتوى إضافي تابع للكورس",
        lessons: unassignedLessons.sort(
          (a, b) => a.lesson_number - b.lesson_number
        ),
      });
    }
  } else if (lessons.length > 0) {
    // If no sections in DB, but lessons exist
    displaySections.push({
      id: "all-lessons",
      title: "منهج وحصص الكورس",
      description: "جميع الحصص والدروس التابعة للمنهج",
      lessons: lessons.sort((a, b) => a.lesson_number - b.lesson_number),
    });
  }

  // Manage open accordion sections (by default, first section is open)
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (displaySections.length > 0) {
      initial[displaySections[0].id] = true;
    }
    return initial;
  });

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const totalLessonsCount = lessons.length;

  return (
    <section aria-labelledby="curriculum-heading" className="w-full">
      <div className="bg-[#111727] rounded-3xl border border-white/10 p-6 sm:p-8 lg:p-10 shadow-xl relative overflow-hidden text-right">
        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 blur-[90px] rounded-full pointer-events-none" />

        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8 pb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="curriculum-heading"
                className="text-xl sm:text-2xl font-black text-white tracking-tight"
              >
                محتوى الكورس
              </h2>
              <p className="text-xs sm:text-sm text-white/60 mt-0.5">
                تصفح أقسام المنهج والحصص المقررة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-xs sm:text-sm px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/80 font-medium">
              {totalLessonsCount > 0
                ? `${totalLessonsCount} حصة دراسية`
                : "قريباً"}
            </span>
            {displaySections.length > 0 && (
              <span className="text-xs sm:text-sm px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/80 font-medium">
                {displaySections.length} أقسام
              </span>
            )}
          </div>
        </div>

        {/* Curriculum Content */}
        {totalLessonsCount === 0 && displaySections.length === 0 ? (
          /* Empty State */
          <div className="p-8 sm:p-12 rounded-2xl bg-[#0D1322] border border-white/5 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
              <BookOpen className="w-7 h-7" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-1">
              لم تتم إضافة حصص لهذا الكورس بعد
            </h3>
            <p className="text-xs sm:text-sm text-white/50 max-w-md leading-relaxed">
              جاري تجهيز ورفع محتوى الحصص والدروس الخاصة بهذا الكورس. تابعنا لمعرفة التحديثات القادمة فور إضافتها.
            </p>
          </div>
        ) : (
          /* Accordion List */
          <div className="space-y-3.5">
            {displaySections.map((sec, idx) => {
              const isOpen = Boolean(openSections[sec.id]);
              const secLessonCount = sec.lessons.length;

              return (
                <div
                  key={sec.id}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                    isOpen
                      ? "bg-[#0D1322] border-primary/40 shadow-[0_0_20px_rgba(46,206,149,0.06)]"
                      : "bg-[#0D1322]/60 border-white/10 hover:border-white/20"
                  }`}
                >
                  {/* Accordion Toggle Header */}
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.id)}
                    className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-right cursor-pointer select-none transition-colors"
                    aria-expanded={isOpen}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/70 text-xs font-bold shrink-0">
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-bold text-white truncate">
                          {sec.title}
                        </div>
                        {sec.description && (
                          <p className="text-xs text-white/50 truncate max-w-md mt-0.5">
                            {sec.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 text-white/60 font-medium">
                        {secLessonCount} {secLessonCount === 1 ? "حصة" : "حصص"}
                      </span>
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-300 ${
                          isOpen
                            ? "rotate-180 text-primary bg-primary/10"
                            : "text-white/40"
                        }`}
                      >
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </div>
                  </button>

                  {/* Section Lessons List */}
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1 border-t border-white/5 divide-y divide-white/5">
                          {secLessonCount === 0 ? (
                            <div className="py-4 text-center text-xs text-white/40 flex items-center justify-center gap-2">
                              <AlertCircle className="w-3.5 h-3.5" />
                              <span>لا توجد حصص مضافة في هذا القسم حالياً</span>
                            </div>
                          ) : (
                            sec.lessons.map((lesson) => (
                              <div
                                key={lesson.id}
                                className="py-3 sm:py-3.5 flex items-center justify-between gap-3 text-right group"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-white/50 text-xs shrink-0 font-medium">
                                    {lesson.lesson_number}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-semibold text-white/90 group-hover:text-primary transition-colors truncate">
                                      {lesson.title}
                                    </div>
                                    {lesson.description && (
                                      <p className="text-[11px] text-white/50 truncate max-w-sm mt-0.5">
                                        {lesson.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 text-white/40 text-xs shrink-0 select-none">
                                  <span className="hidden sm:inline text-[11px] text-white/40">
                                    متاح للمشتركين
                                  </span>
                                  <div className="w-6 h-6 rounded-md bg-white/5 flex items-center justify-center">
                                    <Lock className="w-3 h-3 text-white/40" />
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
