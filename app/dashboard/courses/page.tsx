import React from "react";
import Link from "next/link";
import { BookOpen, Compass, Sparkles } from "lucide-react";
import { requireStudent } from "@/lib/auth/require-student";
import { getStudentDashboardData } from "@/lib/student/dashboard-data";
import { DashboardCourseCard } from "@/components/dashboard/DashboardCourseCard";

export const dynamic = "force-dynamic";

export default async function StudentCoursesPage() {
  const { user, supabase } = await requireStudent("/dashboard/courses");
  const data = await getStudentDashboardData(supabase, user);

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              كورساتي والوحدات المتاحة
            </h1>
            <p className="text-xs sm:text-sm text-white/55">
              الوحدات المجانية التي بدأتها والباقات والوحدات المشترك بها عبر
              المسارين (عام عربي / لغات)
            </p>
          </div>
        </div>

        <Link
          href="/courses"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors self-start sm:self-auto"
        >
          <Compass className="w-4 h-4 text-primary" />
          <span>تصفح جميع الكورسات</span>
        </Link>
      </div>

      {/* Courses List */}
      {data.courseCards.length === 0 ? (
        <div className="p-10 sm:p-14 rounded-3xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg font-extrabold text-white">
              لا توجد وحدات أو اشتراكات نشطة في حسابك بعد
            </h2>
            <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
              يمكنك البدء فوراً بدروس الوحدة الأولى المجانية في أي من مساري
              المنهج (عام عربي أو لغات) أو الاشتراك في باقة الوحدة أو الترم الكامل.
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-sm transition-colors shadow-[0_0_20px_rgba(46,206,149,0.25)]"
          >
            <Compass className="w-4 h-4" />
            <span>استكشف الكورسات الآن</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {data.courseCards.map((card) => (
            <DashboardCourseCard key={card.key} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
