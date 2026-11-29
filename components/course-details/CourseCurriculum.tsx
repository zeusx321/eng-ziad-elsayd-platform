"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Layers,
  ChevronDown,
  BookOpen,
  Lock,
  Unlock,
  Play,
  AlertCircle,
} from "lucide-react";
import { CourseSection, LessonPublicMeta } from "@/types";
import { buildUnitDashboardHref } from "@/lib/auth/redirects";
import { startFreeUnitAction } from "@/lib/actions/student-enrollment";

interface CourseCurriculumProps {
  courseId: string;
  track: string;
  sections: CourseSection[];
  lessons: LessonPublicMeta[];
  isAuthenticated?: boolean;
  accessibleSectionIds?: string[];
  error?: string | null;
}

interface DisplaySection {
  id: string;
  title: string;
  description?: string | null;
  position: number | null;
  isFree: boolean;
  isSubscribed: boolean;
  lessons: LessonPublicMeta[];
}

export default function CourseCurriculum({
  courseId,
  track,
  sections,
  lessons,
  isAuthenticated = false,
  accessibleSectionIds = [],
  error,
}: CourseCurriculumProps) {
  const isEnglishTrack = track?.trim().toLowerCase() === "languages";
  const accessibleSet = new Set(accessibleSectionIds);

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
  const displaySections: DisplaySection[] = [];

  if (sections && sections.length > 0) {
    const sorted = [...sections].sort((a, b) => a.position - b.position);
    sorted.forEach((sec) => {
      const secLessons = [...(lessonsBySection.get(sec.id) || [])].sort(
        (a, b) => a.lesson_number - b.lesson_number
      );
      displaySections.push({
        id: sec.id,
        title: sec.title,
        description: sec.description,
        position: sec.position,
        isFree: Boolean(sec.is_free),
        isSubscribed: !sec.is_free && accessibleSet.has(sec.id),
        lessons: secLessons,
      });
    });

    // Unassigned lessons fallback (always treated as locked)
    if (unassignedLessons.length > 0) {
      displaySections.push({
        id: "unassigned",
        title: "حصص ودروس إضافية",
        description: "محتوى إضافي تابع للكورس",
        position: null,
        isFree: false,
        isSubscribed: false,
        lessons: [...unassignedLessons].sort(
          (a, b) => a.lesson_number - b.lesson_number
        ),
      });
    }
  } else if (lessons.length > 0) {
    // Fallback when sections are absent (always treated as locked)
    displaySections.push({
      id: "all-lessons",
      title: "منهج وحصص الكورس",
      description: "جميع الحصص والدروس التابعة للمنهج",
      position: null,
      isFree: false,
      isSubscribed: false,
      lessons: [...lessons].sort((a, b) => a.lesson_number - b.lesson_number),
    });
  }

  // Open first section and any free unit by default so free lessons are immediately accessible
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (displaySections.length > 0) {
      initial[displaySections[0].id] = true;
    }
    displaySections.forEach((sec) => {
      if (sec.isFree) {
        initial[sec.id] = true;
      }
    });
    return initial;
  });

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const totalLessonsCount = lessons.length;
  const freeBadgeLabel = isEnglishTrack ? "Free" : "مجانية";
  const unlockedBadgeLabel = isEnglishTrack ? "Subscribed" : "مفتوحة باشتراكك";
  const paidBadgeLabel = isEnglishTrack ? "Subscribers Only" : "للمشتركين فقط";
  const watchLessonLabel = isEnglishTrack ? "Watch Lesson" : "شاهد الدرس";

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
                : error
                ? "غير متاح"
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
        {error ? (
          /* Query Error State */
          <div
            role="alert"
            className="p-8 sm:p-10 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-center flex flex-col items-center justify-center gap-3"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white">
              تعذر تحميل منهج الكورس
            </h3>
            <p className="text-xs sm:text-sm text-rose-200/80 max-w-md leading-relaxed">
              {error}
            </p>
          </div>
        ) : totalLessonsCount === 0 && displaySections.length === 0 ? (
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
              const isSectionAccessible = sec.isFree || sec.isSubscribed;

              return (
                <div
                  key={sec.id}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                    isOpen
                      ? isSectionAccessible
                        ? "bg-[#0D1322] border-emerald-500/40 shadow-[0_0_20px_rgba(16,185,129,0.08)]"
                        : "bg-[#0D1322] border-primary/40 shadow-[0_0_20px_rgba(46,206,149,0.06)]"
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
                      <div
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0 ${
                          isSectionAccessible
                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                            : "bg-white/5 border-white/10 text-white/70"
                        }`}
                      >
                        {sec.position ?? idx + 1}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-bold text-white truncate">
                            {sec.title}
                          </span>
                          {sec.isFree ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                              <Unlock className="w-3 h-3" />
                              <span>{freeBadgeLabel}</span>
                            </span>
                          ) : sec.isSubscribed ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                              <Unlock className="w-3 h-3" />
                              <span>{unlockedBadgeLabel}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-300/90 border border-amber-500/25 shrink-0">
                              <Lock className="w-3 h-3" />
                              <span>{paidBadgeLabel}</span>
                            </span>
                          )}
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
                            sec.lessons.map((lesson) => {
                              const unitDashboardHref =
                                isSectionAccessible && lesson.is_published
                                  ? buildUnitDashboardHref({
                                      courseId,
                                      sectionId: sec.id,
                                      lessonId: lesson.id,
                                    })
                                  : null;

                              if (sec.isFree && unitDashboardHref) {
                                return (
                                  <form
                                    key={lesson.id}
                                    action={startFreeUnitAction}
                                    className="py-3 sm:py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-right group hover:bg-emerald-500/5 transition-colors"
                                  >
                                    <input type="hidden" name="courseId" value={courseId} />
                                    <input type="hidden" name="sectionId" value={sec.id} />
                                    <input type="hidden" name="lessonId" value={lesson.id} />
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-xs shrink-0 font-bold">
                                        {lesson.lesson_number}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs sm:text-sm font-semibold text-white/95 truncate">{lesson.title}</div>
                                        {lesson.description && <p className="text-[11px] text-white/50 truncate max-w-sm mt-0.5">{lesson.description}</p>}
                                      </div>
                                    </div>
                                    <button type="submit" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500 hover:text-[#0B101B] text-[11px] sm:text-xs font-bold shrink-0 transition-all">
                                      <Play className="w-3 h-3 fill-current" />
                                      <span>{watchLessonLabel}</span>
                                    </button>
                                  </form>
                                );
                              }

                              const lessonHref = unitDashboardHref
                                ? isAuthenticated
                                  ? unitDashboardHref
                                  : null
                                : null;

                              if (lessonHref) {
                                return (
                                  <Link
                                    key={lesson.id}
                                    href={lessonHref}
                                    className="py-3 sm:py-3.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-3 text-right group hover:bg-emerald-500/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-xs shrink-0 font-bold">
                                        {lesson.lesson_number}
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs sm:text-sm font-semibold text-white/95 group-hover:text-emerald-400 transition-colors truncate">
                                          {lesson.title}
                                        </div>
                                        {lesson.description && (
                                          <p className="text-[11px] text-white/50 truncate max-w-sm mt-0.5">
                                            {lesson.description}
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 group-hover:bg-emerald-500 group-hover:text-[#0B101B] text-[11px] sm:text-xs font-bold shrink-0 transition-all">
                                      <Play className="w-3 h-3 fill-current" />
                                      <span>{watchLessonLabel}</span>
                                    </div>
                                  </Link>
                                );
                              }

                              return (
                                <div
                                  key={lesson.id}
                                  className="py-3 sm:py-3.5 flex items-center justify-between gap-3 text-right select-none"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-white/50 text-xs shrink-0 font-medium">
                                      {lesson.lesson_number}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs sm:text-sm font-semibold text-white/80 truncate">
                                        {lesson.title}
                                      </div>
                                      {lesson.description && (
                                        <p className="text-[11px] text-white/45 truncate max-w-sm mt-0.5">
                                          {lesson.description}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 text-amber-300/80 text-xs shrink-0">
                                    <span className="text-[11px] font-medium">
                                      {paidBadgeLabel}
                                    </span>
                                    <div className="w-6 h-6 rounded-md bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                                      <Lock className="w-3 h-3 text-amber-300/80" />
                                    </div>
                                  </div>
                                </div>
                              );
                            })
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
