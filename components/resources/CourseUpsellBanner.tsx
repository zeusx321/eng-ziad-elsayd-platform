"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles, CheckCircle2 } from "lucide-react";

interface CourseUpsellBannerProps {
  isArabic: boolean;
  courseTitle: string;
  courseSlug: string;
  coursePrice: number | string;
}

export default function CourseUpsellBanner({
  isArabic,
  courseTitle,
  courseSlug,
  coursePrice,
}: CourseUpsellBannerProps) {
  const ArrowIcon = isArabic ? ArrowLeft : ArrowRight;
  const priceDisplay =
    typeof coursePrice === "number"
      ? coursePrice.toLocaleString(isArabic ? "ar-EG" : "en-US")
      : coursePrice;

  return (
    <section className="bg-gradient-to-r from-[#111727] via-[#141E33] to-[#111727] rounded-3xl border border-primary/25 p-6 sm:p-8 lg:p-10 shadow-2xl relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-primary/5 blur-[100px] rounded-full pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
        {/* Text Area */}
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {isArabic ? "الكورس الكامل مع م. زياد السيد" : "Full Course with Eng. Ziad El-Sayed"}
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight leading-snug">
            {isArabic
              ? "عايز تتقن المنهج كامل وتضمن الدرجة النهائية؟"
              : "Master the full curriculum with practical guidance"}
          </h3>

          <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
            {isArabic
              ? `اشترك في ${courseTitle} واحصل على جميع الحصص، بنك الأسئلة الشامل، المذكرات، والمتابعة المستمرة بسعر يبدأ من ${priceDisplay} ج.م فقط.`
              : `Enroll in ${courseTitle} and get access to all units, full question bank, PDF booklets, and continuous academic follow-up starting at ${priceDisplay} EGP.`}
          </p>

          <div className="flex items-center gap-4 text-xs text-white/80 flex-wrap pt-1">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              {isArabic ? "جميع حصص المنهج" : "All Curriculum Lessons"}
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              {isArabic ? "مذكرات شرح وتدريبات" : "Study Guides & Problem Sets"}
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              {isArabic ? "اختبارات دورية" : "Periodic Assessments"}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Link
            href={`/courses/${courseSlug}`}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-sm sm:text-base transition-all shadow-[0_0_24px_rgba(46,206,149,0.3)] hover:shadow-[0_0_30px_rgba(46,206,149,0.5)] active:scale-95 text-center"
          >
            <span>{isArabic ? "استكشف الكورس والاشتراك" : "Explore Course & Plans"}</span>
            <ArrowIcon className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

