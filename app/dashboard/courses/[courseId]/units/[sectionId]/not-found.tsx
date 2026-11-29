import Link from "next/link";
import { BookOpen, Compass } from "lucide-react";

export default function UnitDashboardNotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-4 p-6">
      <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-primary">
        <BookOpen className="w-7 h-7" />
      </div>
      <h1 className="text-xl sm:text-2xl font-black text-white">
        الوحدة أو الكورس غير موجود
      </h1>
      <p className="text-xs sm:text-sm text-white/60 max-w-md leading-relaxed">
        تعذر العثور على الوحدة الدراسية المطلوبة أو أنها لم تعد متاحة. يمكنك استعراض الكورسات المتاحة من صفحة الكورسات.
      </p>
      <div className="flex items-center gap-3 flex-wrap justify-center mt-2">
        <Link
          href="/dashboard/courses"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-[#0B101B] font-bold text-sm"
        >
          <BookOpen className="w-4 h-4" />
          <span>كورساتي</span>
        </Link>
        <Link
          href="/courses"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white font-semibold text-sm"
        >
          <Compass className="w-4 h-4 text-primary" />
          <span>تصفح الكورسات</span>
        </Link>
      </div>
    </div>
  );
}
