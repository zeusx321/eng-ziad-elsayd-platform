import React from "react";
import Link from "next/link";
import {
  Play,
  BookOpen,
  Award,
  CheckCircle2,
  Compass,
  ArrowLeft,
  Lock,
  Sparkles,
  AlertCircle,
  Layers,
  Flame,
  Clock,
} from "lucide-react";
import { requireStudent } from "@/lib/auth/require-student";
import { buildDashboardHref, parseLessonPath } from "@/lib/auth/redirects";
import { getStudentDashboardData } from "@/lib/student/dashboard-data";
import { formatLearningDurationAr } from "@/lib/student/learning-time";
import { DashboardCourseCard } from "@/components/dashboard/DashboardCourseCard";
import { trackLabels } from "@/constants";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{ lesson?: string }>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const resolvedParams = await searchParams;
  const parsedLesson = parseLessonPath(resolvedParams.lesson);
  const intendedLessonPath = parsedLesson?.path ?? null;

  const { user, supabase } = await requireStudent(
    buildDashboardHref(intendedLessonPath)
  );

  const data = await getStudentDashboardData(
    supabase,
    user,
    resolvedParams.lesson ?? null
  );

  const studentFirstName =
    data.profile.full_name?.trim().split(/\s+/)[0] || "طالبنا العزيز";
  const displayName = data.profile.full_name?.trim() || "طالب كودكسا";

  const overallProgressPercent =
    data.accessibleLessonsCount > 0
      ? Math.round(
          (data.completedLessonsCount / data.accessibleLessonsCount) * 100
        )
      : 0;

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 sm:p-7 rounded-3xl bg-gradient-to-l from-[#111727] via-[#111727]/95 to-[#0F1626] border border-white/10 shadow-xl">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold">
             الصف الثاني الثانوي
            </span>
            <span className="text-xs text-white/50">
              {new Date().toLocaleDateString("ar-EG", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            مرحباً، {displayName} 👋
          </h1>
          <p className="text-sm sm:text-base text-white/65 leading-relaxed max-w-2xl">
            أهلاً بيك يا {studentFirstName} في لوحة التعلم.
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold shrink-0 self-start md:self-center ${
            data.currentStreak > 0
              ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
              : "bg-white/5 border-white/10 text-white/65"
          }`}
          title={
            data.activeToday
              ? "تم احتساب نشاطك التعليمي اليوم"
              : "أكمل درساً أو اختباراً اليوم للحفاظ على سلسلتك"
          }
        >
          <Flame
            className={`w-5 h-5 ${
              data.currentStreak > 0
                ? "text-amber-400 fill-amber-400/20"
                : "text-white/40"
            }`}
          />
          <span>
            {data.currentStreak > 0
              ? `${data.currentStreak} ${
                  data.currentStreak === 1 ? "يوم" : "أيام"
                } متتالية`
              : "0 أيام متتالية"}
          </span>
        </div>
      </div>

      {/* Invalid Intended Lesson Warning (if user arrived with mismatched/invalid ?lesson=) */}
      {data.intendedLessonInvalid && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs sm:text-sm flex items-center gap-3"
        >
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>
            الدرس المطلوب غير متاح أو لا يتطابق مع مسار ووحدة منشورة حالياً.
            يمكنك اختيار الدرس المناسب من قائمة الكورسات.
          </span>
        </div>
      )}

      {/* Continue Learning Card */}
      {data.continueLearning && (
        <section
          aria-labelledby="continue-learning-heading"
          className="p-6 sm:p-7 rounded-3xl bg-gradient-to-l from-[#111727] via-[#131D33] to-[#0E1928] border border-primary/35 shadow-[0_0_30px_rgba(46,206,149,0.08)] relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-48 h-48 bg-primary/10 blur-[90px] rounded-full pointer-events-none" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {data.continueLearning.source === "intended"
                      ? "درسك المختار جاهز للمتابعة"
                      : "متابعة التعلم"}
                  </span>
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/75">
                  {(trackLabels as Record<string, string>)[
                    data.continueLearning.track
                  ] || data.continueLearning.track}
                </span>
                {data.continueLearning.isFreeUnit && (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold">
                    الوحدة الأولى المجانية
                  </span>
                )}
              </div>

              <h2
                id="continue-learning-heading"
                className="text-xl sm:text-2xl font-black text-white leading-snug"
              >
                {data.continueLearning.lessonTitle}
              </h2>
              <p className="text-xs sm:text-sm text-white/65">
                {data.continueLearning.courseTitle} • الوحدة{" "}
                {data.continueLearning.unitNumber}:{" "}
                {data.continueLearning.unitTitle} • الدرس{" "}
                {data.continueLearning.lessonNumber}
              </p>
            </div>

            <div className="shrink-0">
              {data.continueLearning.hasAccess ? (
                <Link
                  href={data.continueLearning.href}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-sm sm:text-base transition-all shadow-[0_0_24px_rgba(46,206,149,0.3)] active:scale-95"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>متابعة درسك الآن</span>
                </Link>
              ) : (
                <Link
                  href={`/courses/${data.continueLearning.courseSlug}`}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-sm transition-all"
                >
                  <Lock className="w-4 h-4" />
                  <span>اشترك لفتح هذه الوحدة</span>
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">
              الوحدات المتاحة لك
            </span>
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-2xl font-extrabold text-white">
              {data.accessibleUnitsCount}
            </span>
            <p className="text-[11px] text-white/45 mt-0.5">
              وحدات بدأت فيها أو مشترك بها
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">
              الدروس المكتملة
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-2xl font-extrabold text-emerald-400">
              {data.completedLessonsCount}
              {data.accessibleLessonsCount > 0 && (
                <span className="text-xs font-normal text-white/45">
                  {" "}
                  / {data.accessibleLessonsCount}
                </span>
              )}
            </span>
            <p className="text-[11px] text-white/45 mt-0.5">
              {data.accessibleLessonsCount > 0
                ? `نسبة الإتمام المسجلة: ${overallProgressPercent}%`
                : "بناءً على سجل الإتمام الفعلي"}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">
              وقت التعلم
            </span>
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-lg sm:text-xl font-extrabold text-white">
              {formatLearningDurationAr(data.learningTime.totalSeconds)}
            </span>
            <p className="text-[11px] text-white/45 mt-0.5">
              وقت التعلم اليوم:{" "}
              <span className="text-primary font-semibold">
                {formatLearningDurationAr(data.learningTime.todaySeconds)}
              </span>
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">
              التقييمات المسجلة
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-2xl font-extrabold text-white">
              {data.allAttempts.length}
            </span>
            <p className="text-[11px] text-white/45 mt-0.5">
              محاولات اختبار محفوظة
            </p>
          </div>
        </div>

        
      </div>

      {/* Accessible Courses & Units */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            <span>كورساتي والوحدات المتاحة</span>
          </h2>
          {data.courseCards.length > 0 && (
            <Link
              href="/dashboard/courses"
              className="text-xs text-primary hover:text-primary/80 font-semibold transition-colors flex items-center gap-1"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {data.courseCards.length === 0 ? (
          <div className="p-8 sm:p-10 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">
              لم تبدأ أي كورس أو وحدة دراسية بعد
            </h3>
            <p className="text-xs sm:text-sm text-white/55 max-w-md leading-relaxed">
              تصفح المسارات المتاحة (عام عربي أو لغات) وابدأ بمشاهدة دروس الوحدة
              الأولى مجاناً لتظهر هنا مع متابعة تقدمك.
            </p>
            <Link
              href="/courses"
              className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-xs sm:text-sm transition-colors"
            >
              <Compass className="w-4 h-4" />
              <span>تصفح الكورسات المتاحة</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.courseCards.slice(0, 4).map((card) => (
              <DashboardCourseCard key={card.key} card={card} compact={true} />
            ))}
          </div>
        )}
      </section>

      {/* Recent Completed Quiz / Exam Results */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-primary" />
            <span>أحدث نتائج الاختبارات</span>
          </h2>
          {data.allAttempts.length > 0 && (
            <Link
              href="/dashboard/results"
              className="text-xs text-primary hover:text-primary/80 font-semibold transition-colors flex items-center gap-1"
            >
              <span>عرض جميع النتائج</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {data.recentAttempts.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-2.5">
            <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              لا توجد نتائج اختبارات مسجلة حتى الآن
            </h3>
            <p className="text-xs text-white/50 max-w-md leading-relaxed">
              عند إتمام الاختبارات والتقييمات داخل الدروس ستظهر درجاتك وسجل
              محاولاتك هنا تلقائياً.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                    <th className="py-3.5 px-4 font-semibold">التقييم</th>
                    <th className="py-3.5 px-4 font-semibold">الدرس / الوحدة</th>
                    <th className="py-3.5 px-4 font-semibold">الدرجة</th>
                    <th className="py-3.5 px-4 font-semibold">تاريخ التسليم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.recentAttempts.map((attempt) => (
                    <tr
                      key={attempt.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-white">
                        {attempt.assessmentTitle}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-white/70">
                        {attempt.lessonTitle || attempt.unitTitle || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-bold text-primary">
                        {attempt.score !== null && attempt.total !== null
                          ? `${attempt.score} / ${attempt.total}`
                          : attempt.score !== null
                          ? `${attempt.score}`
                          : "—"}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-white/60">
                        {attempt.submittedAt
                          ? new Date(attempt.submittedAt).toLocaleDateString(
                              "ar-EG",
                              {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              }
                            )
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
