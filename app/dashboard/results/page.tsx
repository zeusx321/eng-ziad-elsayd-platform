import React from "react";
import Link from "next/link";
import { Award, Calendar, BookOpen, Compass } from "lucide-react";
import { requireStudent } from "@/lib/auth/require-student";
import { getStudentDashboardData } from "@/lib/student/dashboard-data";
import { trackLabels } from "@/constants";

export const dynamic = "force-dynamic";

export default async function StudentResultsPage() {
  const { user, supabase } = await requireStudent("/dashboard/results");
  const data = await getStudentDashboardData(supabase, user);

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              نتائجي وسجل التقييمات
            </h1>
            <p className="text-xs sm:text-sm text-white/55">
              عرض الدرجات الحقيقية وسجل محاولات الاختبارات والتقييمات المسلمة
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/courses"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors self-start sm:self-auto"
        >
          <BookOpen className="w-4 h-4 text-primary" />
          <span>العودة إلى كورساتي</span>
        </Link>
      </div>

      {/* Results Content */}
      {data.allAttempts.length === 0 ? (
        <div className="p-10 sm:p-14 rounded-3xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40">
            <Award className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg font-extrabold text-white">
              لم تسجل أي محاولات اختبار حتى الآن
            </h2>
            <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
              لا توجد درجات أو اختبارات مكتملة في حسابك حالياً. بمجرد تفعيل
              وإتمام الاختبارات التقييمية ستظهر جميع نتائجك وتفاصيل محاولاتك هنا.
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-xs sm:text-sm transition-colors"
          >
            <Compass className="w-4 h-4" />
            <span>استكشف الدروس والوحدات</span>
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                  <th className="py-4 px-5 font-semibold">عنوان التقييم</th>
                  <th className="py-4 px-4 font-semibold">الدرس / الوحدة</th>
                  <th className="py-4 px-4 font-semibold">المسار</th>
                  <th className="py-4 px-4 font-semibold">الدرجة</th>
                  <th className="py-4 px-4 font-semibold">تاريخ التسليم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.allAttempts.map((attempt) => {
                  const trackText = attempt.track
                    ? (trackLabels as Record<string, string>)[attempt.track] ||
                      attempt.track
                    : "—";

                  const percentage =
                    attempt.score !== null &&
                    attempt.total !== null &&
                    attempt.total > 0
                      ? Math.round((attempt.score / attempt.total) * 100)
                      : null;

                  return (
                    <tr
                      key={attempt.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-4 px-5 font-bold text-white">
                        {attempt.assessmentTitle}
                      </td>
                      <td className="py-4 px-4 text-xs text-white/75">
                        <div className="flex flex-col gap-0.5">
                          <span>{attempt.lessonTitle || "—"}</span>
                          {attempt.unitTitle && (
                            <span className="text-[11px] text-white/45">
                              {attempt.unitTitle}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-white/70">
                        {trackText}
                      </td>
                      <td className="py-4 px-4">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-primary/10 border border-primary/25 text-primary font-bold text-xs">
                          <span>
                            {attempt.score !== null && attempt.total !== null
                              ? `${attempt.score} / ${attempt.total}`
                              : attempt.score !== null
                              ? `${attempt.score}`
                              : "—"}
                          </span>
                          {percentage !== null && (
                            <span className="text-[11px] text-white/60 font-medium">
                              ({percentage}%)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-white/60 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-white/40" />
                          <span>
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
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
