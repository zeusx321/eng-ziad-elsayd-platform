"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, Award, Lock, LogIn, CheckCircle2, Clock } from "lucide-react";

interface AssessmentCardProps {
  type: "practice" | "quiz";
  title: string;
  description: string;
  badgeText: string;
  isFreeUnit: boolean;
  hasAccess: boolean;
  isAuthenticated: boolean;
  isArabic: boolean;
  returnUrl: string;
  courseSlug: string;
}

export default function AssessmentCard({
  type,
  title,
  description,
  badgeText,
  isFreeUnit,
  hasAccess,
  isAuthenticated,
  isArabic,
  returnUrl,
  courseSlug,
}: AssessmentCardProps) {
  const isAccessible = isFreeUnit || hasAccess;
  const isPractice = type === "practice";
  const Icon = isPractice ? Sparkles : Award;
  const iconColor = isPractice ? "text-primary" : "text-amber-400";
  const iconBg = isPractice ? "bg-primary/10 border-primary/25" : "bg-amber-400/10 border-amber-400/25";

  return (
    <div className="bg-[#111727] rounded-3xl border border-white/10 p-5 sm:p-6 shadow-xl flex flex-col justify-between gap-5 relative overflow-hidden group hover:border-white/20 transition-all duration-300">
      {/* Top Header */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className={`w-12 h-12 rounded-2xl ${iconBg} border flex items-center justify-center ${iconColor} shrink-0 shadow-md`}>
            <Icon className="w-6 h-6" />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/70">
              {badgeText}
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-primary/15 text-primary">
              {isPractice
                ? isArabic ? "تصحيح فوري" : "Instant Feedback"
                : isArabic ? "تقييم بدرجة" : "Graded Quiz"}
            </span>
          </div>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-white mb-1.5 leading-snug group-hover:text-primary transition-colors">
          {title}
        </h3>

        <p className="text-xs sm:text-sm text-white/60 leading-relaxed mb-4">
          {description}
        </p>

        {/* Feature Highlights */}
        <div className="space-y-2 mb-2">
          <div className="flex items-center gap-2 text-xs text-white/75">
            <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              {isPractice
                ? isArabic
                  ? "إظهار وتوضيح الإجابة الصحيحة مباشرة بعد كل سؤال"
                  : "Immediate explanation after each answered question"
                : isArabic
                  ? "احتساب النتيجة النهائية ونقاط الضعف بعد إرسال الاختبار"
                  : "Final grade and breakdown calculated upon submission"}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-white/75">
            <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              {isArabic
                ? "متطابق مع أحدث نماذج أسئلة امتحانات الثانوية العامة"
                : "Aligned with current secondary examination standards"}
            </span>
          </div>
        </div>
      </div>

      {/* Action Area based on Auth & Plan state */}
      <div className="pt-3 border-t border-white/5">
        {!isAccessible ? (
          /* Locked for paid unit without subscription */
          <div className="space-y-2">
            <Link
              href={`/courses/${courseSlug}`}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 flex items-center justify-center gap-2 transition-all"
            >
              <Lock className="w-4 h-4" />
              <span>{isArabic ? "مخصص للمشتركين" : "Requires Subscription"}</span>
            </Link>
            <p className="text-[11px] text-white/40 text-center">
              {isArabic
                ? "اشترك لفتح التدريبات التفاعلية واختبارات الوحدة"
                : "Subscribe to unlock interactive tests and quizzes"}
            </p>
          </div>
        ) : !isAuthenticated ? (
          /* Needs Login first */
          <div className="space-y-2">
            <Link
              href={`/login?returnUrl=${encodeURIComponent(returnUrl)}`}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-primary hover:bg-[#28b885] text-[#0B101B] flex items-center justify-center gap-2 transition-all shadow-[0_0_15px_rgba(46,206,149,0.25)] active:scale-[0.99]"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {isArabic
                  ? isPractice ? "تسجيل الدخول لبدء التدريب" : "تسجيل الدخول للاختبار"
                  : isPractice ? "Log In to Start Practice" : "Log In to Take Quiz"}
              </span>
            </Link>
            <p className="text-[11px] text-white/50 text-center">
              {isArabic
                ? "يتطلب تسجيل الدخول لحفظ تقدمك ودرجاتك"
                : "Log in required to track progress and grades"}
            </p>
          </div>
        ) : (
          /* Authenticated: Phase 1 safe placeholder (no fake questions or exposed answers) */
          <div className="space-y-2">
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-white/5 border border-white/10 text-white/50 flex items-center justify-center gap-2 cursor-not-allowed select-none"
            >
              <Clock className="w-4 h-4 text-primary" />
              <span>
                {isArabic
                  ? "المرحلة القادمة - قيد التطوير والاعتماد"
                  : "Phase 2 - Assessment Engine in Progress"}
              </span>
            </button>
            <p className="text-[11px] text-white/50 text-center">
              {isArabic
                ? "يتم تجهيز بنك الأسئلة مع التصحيح السحابي الآمن."
                : "Secure question engine and server-side grading arriving in Phase 2."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

