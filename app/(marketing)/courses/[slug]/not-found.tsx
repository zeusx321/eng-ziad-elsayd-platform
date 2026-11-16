import React from "react";
import Link from "next/link";
import { SearchX, BookOpen, ChevronLeft } from "lucide-react";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";

export default function CourseNotFound() {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0B101B] text-[#F0FDF4] font-sans flex flex-col justify-between"
    >
      <Navbar />

      <main className="flex-1 flex items-center justify-center py-32 px-5 sm:px-8">
        <div className="w-full max-w-lg mx-auto bg-[#111727] border border-white/10 rounded-3xl p-8 sm:p-12 text-center shadow-2xl relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div className="absolute top-0 right-1/2 translate-x-1/2 w-48 h-48 bg-primary/10 blur-[90px] rounded-full pointer-events-none" />

          {/* Icon */}
          <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center text-primary mb-6 shadow-inner">
            <SearchX className="w-8 h-8 sm:w-10 sm:h-10 text-primary" />
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">
            الكورس غير موجود
          </h1>

          <p className="text-sm sm:text-base text-white/60 leading-relaxed mb-8">
            لم نتمكن من العثور على الكورس المطلوب. قد يكون الرابط غير صحيح، أو أن الكورس غير متاح للنشر في الوقت الحالي.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/courses"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-sm sm:text-base transition-all duration-200 shadow-[0_0_20px_rgba(46,206,149,0.25)]"
            >
              <BookOpen className="w-4 h-4" />
              <span>تصفح جميع الكورسات</span>
            </Link>

            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-medium text-sm sm:text-base transition-all duration-200"
            >
              <span>الرئيسية</span>
              <ChevronLeft className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

