import React from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Lock,
  Play,
  Sparkles,
  Unlock,
  AlertCircle,
} from "lucide-react";
import type { Course, CourseSection, LessonPublicMeta } from "@/types";
import { gradeLabels, trackLabels } from "@/constants";
import { buildUnitDashboardHref } from "@/lib/auth/redirects";
import LessonVideoPlayer from "@/components/resources/LessonVideoPlayer";
import { LessonCompletionButton } from "@/components/dashboard/LessonCompletionButton";

export interface UnitDashboardViewProps {
  course: Course;
  section: CourseSection;
  lessons: LessonPublicMeta[];
  selectedLesson: LessonPublicMeta | null;
  explanationVideoUrl: string | null;
  solutionVideoUrl: string | null;
  hasAccess: boolean;
  isFreeUnit: boolean;
  lessonNotFound?: boolean;
  isLessonCompleted?: boolean;
}

export function UnitDashboardView({
  course,
  section,
  lessons,
  selectedLesson,
  explanationVideoUrl,
  solutionVideoUrl,
  hasAccess,
  isFreeUnit,
  lessonNotFound = false,
  isLessonCompleted = false,
}: UnitDashboardViewProps) {
  const isArabic = course.track?.trim().toLowerCase() !== "languages";
  const contentDir = isArabic ? "rtl" : "ltr";
  const BreadcrumbArrow = ChevronLeft;

  const trackLabel = isArabic
    ? (trackLabels as Record<string, string>)[course.track] || course.track
    : "Languages";
  const gradeLabel = isArabic
    ? (gradeLabels as Record<string, string>)[course.grade] ||
      course.grade ||
      "2 ثانوي"
    : "Grade 2";

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Breadcrumbs */}
      <nav
        aria-label="مسار التنقل"
        className="flex items-center gap-2 text-xs sm:text-sm text-white/50 flex-wrap"
      >
        <Link href="/dashboard" className="hover:text-primary transition-colors">
          الرئيسية
        </Link>
        <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
        <Link
          href="/dashboard/courses"
          className="hover:text-primary transition-colors"
        >
          كورساتي
        </Link>
        <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
        <Link
          href={`/courses/${course.slug}`}
          className="hover:text-primary transition-colors truncate max-w-[200px]"
        >
          {course.title}
        </Link>
        <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
        <span className="text-primary font-semibold truncate max-w-[220px]">
          {isArabic
            ? `الوحدة ${section.position}: ${section.title}`
            : `Unit ${section.position}: ${section.title}`}
        </span>
      </nav>

      {/* Course & Unit Header */}
      <header
        dir={contentDir}
        className="p-6 sm:p-7 rounded-3xl bg-gradient-to-l from-[#111727] via-[#131D33] to-[#0E1928] border border-white/10 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5"
      >
        <div className="space-y-2.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary text-[#0B101B]">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>{gradeLabel}</span>
            </span>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-white/85">
              {trackLabel}
            </span>
            {isFreeUnit ? (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <Unlock className="w-3.5 h-3.5" />
                <span>{isArabic ? "وحدة مجانية" : "Free Unit"}</span>
              </span>
            ) : hasAccess ? (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isArabic ? "متاحة باشتراكك" : "Subscribed"}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Lock className="w-3.5 h-3.5" />
                <span>{isArabic ? "وحدة مقفولة" : "Locked Unit"}</span>
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight">
            {isArabic
              ? `الوحدة ${section.position}: ${section.title}`
              : `Unit ${section.position}: ${section.title}`}
          </h1>

          <p className="text-xs sm:text-sm text-white/65 leading-relaxed max-w-2xl">
            {course.title}
            {section.description ? ` — ${section.description}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <Link
            href="/dashboard/courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] text-xs sm:text-sm font-bold transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>{isArabic ? "العودة إلى كورساتي" : "Back to My Courses"}</span>
          </Link>
          <Link
            href={`/courses/${course.slug}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors"
          >
            <BookOpen className="w-4 h-4 text-primary" />
            <span>{isArabic ? "تفاصيل الكورس" : "Course Details"}</span>
          </Link>
        </div>
      </header>

      {/* Non-blocking notice if requested ?lesson= was not found in this unit */}
      {lessonNotFound && hasAccess && (
        <div
          dir={contentDir}
          role="alert"
          className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs sm:text-sm flex items-center gap-3"
        >
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>
            {isArabic
              ? "الدرس المطلوب غير موجود أو غير منشور في هذه الوحدة؛ تم عرض أول درس متاح في الوحدة."
              : "The requested lesson is unavailable in this unit; showing the first available lesson instead."}
          </span>
        </div>
      )}

      {/* Main Unit Learning Workspace */}
      <div
        dir={contentDir}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Unit Sidebar: Published Lessons */}
        <aside
          aria-label={isArabic ? "دروس الوحدة" : "Unit Lessons"}
          className="lg:col-span-4 bg-[#111727] rounded-2xl border border-white/10 p-5 shadow-xl space-y-4 lg:sticky lg:top-6"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white">
                  {isArabic ? "دروس الوحدة" : "Unit Lessons"}
                </h2>
                <p className="text-[11px] text-white/50">
                  {lessons.length}{" "}
                  {isArabic
                    ? lessons.length === 1
                      ? "درس منشور"
                      : "دروس منشورة"
                    : lessons.length === 1
                    ? "published lesson"
                    : "published lessons"}
                </p>
              </div>
            </div>
          </div>

          {lessons.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#0D1322] border border-white/5 text-center space-y-2">
              <Clock className="w-6 h-6 text-white/40 mx-auto" />
              <p className="text-xs font-semibold text-white/75">
                {isArabic
                  ? "لا توجد دروس منشورة في هذه الوحدة بعد"
                  : "No published lessons in this unit yet"}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {lessons.map((lesson) => {
                const isSelected = selectedLesson?.id === lesson.id;
                const lessonHref = hasAccess
                  ? buildUnitDashboardHref({
                      courseId: course.id,
                      sectionId: section.id,
                      lessonId: lesson.id,
                    })
                  : null;

                if (!lessonHref) {
                  return (
                    <li
                      key={lesson.id}
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3 opacity-75 select-none"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-xs font-bold text-white/50 shrink-0">
                          {lesson.lesson_number}
                        </span>
                        <span className="text-xs sm:text-sm font-medium text-white/70 truncate">
                          {lesson.title}
                        </span>
                      </div>
                      <Lock className="w-3.5 h-3.5 text-amber-300/80 shrink-0" />
                    </li>
                  );
                }

                return (
                  <li key={lesson.id}>
                    <Link
                      href={lessonHref}
                      aria-current={isSelected ? "page" : undefined}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                        isSelected
                          ? "bg-primary/15 border-primary text-white shadow-[0_0_16px_rgba(46,206,149,0.12)]"
                          : "bg-[#0D1322] border-white/10 hover:border-white/25 text-white/80 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected
                              ? "bg-primary text-[#0B101B]"
                              : "bg-white/5 border border-white/10 text-white/70"
                          }`}
                        >
                          {lesson.lesson_number}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold truncate">
                            {lesson.title}
                          </div>
                          {lesson.description && (
                            <p className="text-[11px] text-white/50 truncate mt-0.5">
                              {lesson.description}
                            </p>
                          )}
                        </div>
                      </div>
                      {isSelected ? (
                        <Play className="w-3.5 h-3.5 text-primary fill-current shrink-0" />
                      ) : isArabic ? (
                        <ChevronLeft className="w-4 h-4 text-white/35 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-white/35 shrink-0" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Main Lesson Area */}
        <section className="lg:col-span-8 flex flex-col gap-6 min-w-0">
          {!hasAccess ? (
            /* Locked Paid Unit State — never exposes protected content */
            <div className="p-8 sm:p-10 rounded-3xl bg-[#111727] border border-amber-500/30 text-center flex flex-col items-center justify-center gap-4 shadow-xl">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-2 max-w-md">
                <h2 className="text-lg sm:text-xl font-black text-white">
                  {isArabic
                    ? "هذه الوحدة مخصصة للمشتركين"
                    : "This Unit Requires an Active Subscription"}
                </h2>
                <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
                  {isArabic
                    ? "لا يوجد اشتراك نشط يغطي هذه الوحدة في حسابك حالياً. يمكنك العودة إلى صفحة الكورس لاستعراض خطط الاشتراك المتاحة."
                    : "You do not currently have an active subscription covering this unit. Return to the course page to review available subscription options."}
                </p>
              </div>
              <Link
                href={`/courses/${course.slug}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-sm transition-all shadow-[0_0_20px_rgba(46,206,149,0.25)]"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {isArabic ? "العودة لصفحة الكورس" : "Back to Course Page"}
                </span>
              </Link>
            </div>
          ) : !selectedLesson ? (
            /* Empty Unit State (no published lessons yet) */
            <div className="p-8 sm:p-12 rounded-3xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-4 shadow-xl">
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-primary/70">
                <Clock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h2 className="text-lg font-extrabold text-white">
                  {isArabic
                    ? "جاري تجهيز دروس هذه الوحدة"
                    : "Lessons Are Being Prepared"}
                </h2>
                <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
                  {isArabic
                    ? "لم يتم نشر أي دروس داخل هذه الوحدة حتى الآن. ستظهر الدروس هنا فور نشرها."
                    : "No lessons have been published in this unit yet. They will appear here once published."}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Selected Lesson Details Card */}
              <div className="bg-[#111727] rounded-2xl border border-white/10 p-5 sm:p-6 space-y-3 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {isArabic
                          ? `الدرس ${selectedLesson.lesson_number}`
                          : `Lesson ${selectedLesson.lesson_number}`}
                      </span>
                    </span>
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white/5 text-white/75 border border-white/10">
                      {isArabic
                        ? `الوحدة ${section.position}: ${section.title}`
                        : `Unit ${section.position}: ${section.title}`}
                    </span>
                  </div>

                  <LessonCompletionButton
                    key={selectedLesson.id}
                    lessonId={selectedLesson.id}
                    initialCompleted={isLessonCompleted}
                    isArabic={isArabic}
                  />
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {selectedLesson.title}
                </h2>

                <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                  {selectedLesson.description ||
                    (isArabic
                      ? "شرح مبسط ومرتب لمفاهيم الدرس المقررة ضمن لوحة تعلم الوحدة."
                      : "Structured explanation and practice for this lesson inside the Unit Learning Dashboard.")}
                </p>
              </div>

              {/* Explanation Video (or Coming Soon empty state) */}
              <LessonVideoPlayer
                title={isArabic ? "فيديو الشرح الأساسي" : "Main Lecture Video"}
                subtitle={
                  isArabic
                    ? "شرح مفاهيم وقواعد الدرس خطوة بخطوة"
                    : "Step-by-step explanation of the lesson concepts"
                }
                videoUrl={explanationVideoUrl}
                isFreeUnit={isFreeUnit}
                hasAccess={hasAccess}
                isArabic={isArabic}
                courseSlug={course.slug}
                courseId={course.id}
                sectionId={section.id}
                lessonId={selectedLesson.id}
                activityType="explanation_video"
                trackTime={hasAccess}
              />

              {/* Solution Video (or Coming Soon empty state) */}
              <LessonVideoPlayer
                title={
                  isArabic
                    ? "فيديو حل التمارين والأسئلة"
                    : "Problem-Solving Video"
                }
                subtitle={
                  isArabic
                    ? "تطبيقات عملية وحل أسئلة على الدرس"
                    : "Worked exercises and exam-style practice"
                }
                videoUrl={solutionVideoUrl}
                isFreeUnit={isFreeUnit}
                hasAccess={hasAccess}
                isArabic={isArabic}
                courseSlug={course.slug}
                courseId={course.id}
                sectionId={section.id}
                lessonId={selectedLesson.id}
                activityType="solution_video"
                trackTime={hasAccess}
              />

              {/* Minimal Materials Placeholder / Empty State */}
              <div className="bg-[#111727] rounded-2xl border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      {isArabic
                        ? "مذكرات الـ PDF والتدريبات التفاعلية"
                        : "Lesson Notes & Interactive Practice"}
                    </h3>
                    <p className="text-xs text-white/55 mt-1 leading-relaxed">
                      {isArabic
                        ? "مذكرات الشرح والأسئلة والتدريب التفاعلي لهذا الدرس قيد التجهيز وسيتم إضافتها هنا قريبًا."
                        : "PDF notes and interactive practice for this lesson are being prepared and will appear here soon."}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/5 text-white/65 border border-white/10 shrink-0 self-start sm:self-center">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  <span>{isArabic ? "قريبًا" : "Coming Soon"}</span>
                </span>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
