"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CreditCard,
  Calendar,
  BookOpen,
  Info,
  Clock,
  Sparkles,
  AlertCircle,
  Play,
  Unlock,
} from "lucide-react";
import type {
  Course,
  CoursePlan,
  CoursePlanSectionRecord,
  CourseSection,
  LessonPublicMeta,
} from "@/types";
import {
  buildCoursePlanPresentations,
  getPlanBillingLabel,
  isFullTermPlan,
  sortCoursePlans,
} from "@/lib/courses/plan-utils";
import { startFreeUnitAction } from "@/lib/actions/student-enrollment";

export { getPlanBillingLabel, isFullTermPlan, sortCoursePlans };

interface EnrollmentCardProps {
  course: Course;
  plans: CoursePlan[];
  sections?: CourseSection[];
  planSections?: CoursePlanSectionRecord[];
  planSectionsReadable?: boolean;
  lessons?: LessonPublicMeta[];
  isAuthenticated?: boolean;
  hasFreeUnit?: boolean;
  plansError?: string | null;
}

export default function EnrollmentCard({
  course,
  plans,
  sections = [],
  planSections = [],
  planSectionsReadable = true,
  lessons = [],
  isAuthenticated = false,
  hasFreeUnit = false,
  plansError = null,
}: EnrollmentCardProps) {
  const isEnglishTrack = course.track?.trim().toLowerCase() === "languages";

  const presentations = useMemo(
    () =>
      buildCoursePlanPresentations({
        courseId: course.id,
        plans,
        sections,
        planSections,
        lessons,
        planSectionsReadable,
        isEnglish: isEnglishTrack,
      }),
    [
      course.id,
      plans,
      sections,
      planSections,
      lessons,
      planSectionsReadable,
      isEnglishTrack,
    ]
  );

  const freeSections = useMemo(
    () =>
      sections
        .filter((sec) => sec.course_id === course.id && Boolean(sec.is_free))
        .sort((a, b) => a.position - b.position),
    [sections, course.id]
  );

  // Manage selected plan state (default to first sorted plan: Unit 1)
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    presentations.length > 0 ? presentations[0].plan.id : ""
  );

  const activePlanId =
    selectedPlanId && presentations.some((p) => p.plan.id === selectedPlanId)
      ? selectedPlanId
      : presentations[0]?.plan.id || "";

  const selectedPresentation =
    presentations.find((p) => p.plan.id === activePlanId) || presentations[0];
  const selectedPlan = selectedPresentation?.plan;

  const isFreePlanSelected = Boolean(selectedPresentation?.isFreeUnit);
  const isAvailable = Boolean(selectedPlan?.is_available);

  const getTermLabel = (term: number | string | undefined) => {
    const t = Number(term);
    if (isEnglishTrack) {
      return t === 2 ? "Term 2" : "Term 1";
    }
    return t === 2 ? "الترم الثاني" : "الترم الأول";
  };

  // Determine current active display price
  const displayPrice = selectedPlan
    ? selectedPlan.price
    : typeof course.price === "number"
    ? course.price
    : Number(course.price) || 0;

  const hasPlans = presentations.length > 0;
  const fallbackFreeSection = freeSections[0] ?? null;

  const renderFreeUnitForm = (section: CourseSection) => (
    <form action={startFreeUnitAction}>
      <input type="hidden" name="courseId" value={course.id} />
      <input type="hidden" name="sectionId" value={section.id} />
      <button type="submit" className="w-full py-3.5 px-4 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-all duration-200 bg-emerald-500 text-[#0B101B] hover:bg-emerald-400 cursor-pointer shadow-[0_0_24px_rgba(16,185,129,0.28)] active:scale-[0.99]">
        <Play className="w-4 h-4 fill-current" />
        <span>{startFreeLabel}</span>
      </button>
    </form>
  );

  const freeBadgeText = isEnglishTrack ? "Free" : "مجانية";
  const freePriceText = isEnglishTrack ? "Free" : "مجاني";
  const startFreeLabel = isEnglishTrack ? "Start Free Unit" : "ابدأ الوحدة مجانًا";
  const comingSoonTag = isEnglishTrack ? "Coming Soon" : "قريبًا";
  const showFreeNotice = hasFreeUnit || freeSections.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="w-full bg-[#111727] rounded-3xl border border-white/10 p-6 sm:p-7 shadow-2xl relative overflow-hidden text-right"
    >
      {/* Ambient background glow */}
      <div className="absolute top-0 right-0 w-36 h-36 bg-primary/10 blur-[80px] rounded-full pointer-events-none" />

      {/* Header / Price section */}
      <div className="pb-5 border-b border-white/10">
        <span className="text-xs text-white/60 font-medium">
          {isFreePlanSelected ? "تكلفة الوحدة" : "سعر الاشتراك"}
        </span>
        <div className="flex items-baseline justify-between mt-1.5 flex-wrap gap-2">
          {isFreePlanSelected ? (
            <div className="flex items-center gap-2">
              <span className="text-3xl sm:text-4xl font-black text-emerald-400">
                {freePriceText}
              </span>
              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                <Unlock className="w-3 h-3" />
                <span>{freeBadgeText}</span>
              </span>
            </div>
          ) : (
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-black text-primary">
                {displayPrice.toLocaleString("ar-EG")}
              </span>
              <span className="text-sm font-semibold text-white/70">
                جنيه مصري
              </span>
            </div>
          )}

          {selectedPresentation && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedPresentation.isFullTerm && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30 font-bold">
                  الأوفر
                </span>
              )}
              <span className="text-xs px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                {selectedPresentation.label}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Free First Unit Notice */}
      {showFreeNotice && (
        <div className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5 text-xs text-emerald-300 leading-relaxed">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="font-bold text-emerald-300">
              {isEnglishTrack
                ? "Free Unit 1 Access:"
                : "الوحدة الأولى مجانية:"}
            </strong>{" "}
            {isEnglishTrack
              ? "Enter Unit 1 for free right after signing in before subscribing to the remaining units."
              : "يمكنك دخول الوحدة الأولى ومشاهدة دروسها مجانًا فور تسجيل الدخول قبل الاشتراك في باقي الوحدات."}
          </span>
        </div>
      )}

      {hasPlans && selectedPresentation ? (
        <div className="mt-5 space-y-5">
          {/* Plan Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-white/70">
              اختر خطة الاشتراك المناسبة:
            </label>
            <div className="grid grid-cols-1 gap-2">
              {presentations.map((item) => {
                const { plan, label, isFullTerm, isFreeUnit, actualLessonCount } =
                  item;
                const isSelected = plan.id === activePlanId;
                const planAvailable = Boolean(plan.is_available);

                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    aria-pressed={isSelected}
                    className={`w-full p-3.5 rounded-xl border text-right transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? isFreeUnit
                          ? "bg-emerald-500/15 border-emerald-400/70 shadow-[0_0_15px_rgba(16,185,129,0.16)] text-white"
                          : "bg-primary/15 border-primary shadow-[0_0_15px_rgba(46,206,149,0.15)] text-white"
                        : isFullTerm
                        ? "bg-[#141C2E] border-primary/30 hover:border-primary/50 text-white/85 hover:text-white"
                        : "bg-white/5 border-white/10 hover:border-white/20 text-white/70 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? isFreeUnit
                              ? "border-emerald-400 bg-emerald-400 text-[#0B101B]"
                              : "border-primary bg-primary text-[#0B101B]"
                            : "border-white/30"
                        }`}
                      >
                        {isSelected && (
                          <div className="w-2 h-2 rounded-full bg-[#0B101B]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-white truncate">
                            {label}
                          </span>
                          {isFreeUnit && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 shrink-0">
                              {freeBadgeText}
                            </span>
                          )}
                          {isFullTerm && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-primary/20 text-primary border border-primary/30 shrink-0">
                              الأوفر
                            </span>
                          )}
                          {!isFreeUnit && !planAvailable && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white/65 border border-white/10 shrink-0">
                              {comingSoonTag}
                            </span>
                          )}
                        </div>
                        {actualLessonCount > 0 && (
                          <div className="text-[11px] text-white/50 mt-0.5">
                            {actualLessonCount} حصة متضمنة
                          </div>
                        )}
                      </div>
                    </div>

                    {isFreeUnit ? (
                      <div className="text-sm font-black text-emerald-400 shrink-0">
                        {freePriceText}
                      </div>
                    ) : (
                      <div className="text-sm font-black text-primary shrink-0">
                        {plan.price.toLocaleString("ar-EG")} ج.م
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Plan Features / Summary */}
          <div className="space-y-3 py-1">
            <div className="text-xs font-semibold text-white/60 mb-2">
              مميزات الخطة:
            </div>

            <div className="flex items-center gap-3 text-xs sm:text-sm text-white/85">
              <div className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                <Check className="w-3.5 h-3.5" />
              </div>
              <span>
                {selectedPresentation.actualLessonCount > 0
                  ? `يتضمن ${selectedPresentation.actualLessonCount} حصة دراسية`
                  : selectedPresentation.isFullTerm
                  ? "إمكانية الوصول لجميع حصص المنهج بالكامل"
                  : "إمكانية الوصول لجميع حصص الوحدة"}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs sm:text-sm text-white/85">
              <div className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <span>
                الفصل الدراسي: {getTermLabel(selectedPlan?.term)}
                {selectedPlan?.academic_year
                  ? ` (${selectedPlan.academic_year})`
                  : ""}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs sm:text-sm text-white/85">
              <div className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                <BookOpen className="w-3.5 h-3.5" />
              </div>
              <span>تدريبات عملية وأسئلة تفاعلية مع المحتوى</span>
            </div>
          </div>

          {/* CTA Action Button */}
          <div className="pt-2">
            {isFreePlanSelected && selectedPresentation.freeSection ? (
              <>
                {renderFreeUnitForm(selectedPresentation.freeSection)}
                <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] sm:text-xs text-emerald-200/90 leading-relaxed">
                  <Unlock className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    {isAuthenticated
                      ? "هذه الوحدة مجانية ومفتوحة لحسابك — ادخل مباشرة لبدء الدروس."
                      : "سجّل الدخول أو أنشئ حسابًا مجانيًا للوصول الفوري إلى لوحة تعلم الوحدة."}
                  </span>
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="w-full py-3.5 px-4 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 select-none transition-all duration-200 bg-white/10 text-white/50 border border-white/10 cursor-not-allowed opacity-90"
                >
                  <CreditCard className="w-4 h-4 text-white/40" />
                  <span>
                    {isAvailable
                      ? isEnglishTrack
                        ? "Enrollment Opening Soon"
                        : "الدفع الإلكتروني قريبًا"
                      : isEnglishTrack
                      ? "Coming Soon"
                      : "الاشتراك متاح قريبًا"}
                  </span>
                </button>

                <div className="flex items-start gap-2.5 mt-3.5 p-3.5 rounded-2xl bg-primary/10 border border-primary/20 text-xs text-white/80 leading-relaxed">
                  {!isAvailable ? (
                    <>
                      <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-primary block mb-0.5">
                          الاشتراك يفتح قريبًا
                        </span>
                        <span>
                          سيتم فتح باب الاشتراك وتفعيل الدفع الإلكتروني لهذه الخطة قريبًا جدًا. يمكنك الآن استعراض الخطط والاطلاع على تفاصيل الوحدات والأسعار.
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                      <span>
                        بوابة الدفع الإلكتروني قيد التجهيز حالياً. سيتم إتاحة الدفع قريباً.
                      </span>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : plansError ? (
        /* Error State when plans query fails */
        <div className="mt-5 space-y-4">
          {fallbackFreeSection && (
            renderFreeUnitForm(fallbackFreeSection)
          )}
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-center space-y-2">
            <div className="w-10 h-10 mx-auto rounded-full bg-rose-500/15 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-white">
              تعذر تحميل خطط الاشتراك
            </h4>
            <p className="text-xs text-rose-200/80 leading-relaxed">
              {plansError}
            </p>
          </div>
        </div>
      ) : (
        /* Empty State when no plans are returned from DB */
        <div className="mt-5 space-y-4">
          {fallbackFreeSection && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white">
                  {fallbackFreeSection.title}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                  {freePriceText}
                </span>
              </div>
              {renderFreeUnitForm(fallbackFreeSection)}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center space-y-2">
            <div className="w-10 h-10 mx-auto rounded-full bg-white/10 flex items-center justify-center text-white/60">
              <Clock className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-white">
              باقات الاشتراك المدفوعة قريبًا
            </h4>
            <p className="text-xs text-white/50 leading-relaxed">
              لم يتم تفعيل خطط الاشتراك المدفوعة لهذا الكورس حتى الآن. يرجى متابعتنا لاحقاً لمعرفة موعد بدء التسجيل.
            </p>
          </div>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-white/5 text-white/40 border border-white/10 cursor-not-allowed text-center select-none"
          >
            الاشتراك المدفوع متاح قريبًا
          </button>
        </div>
      )}
    </motion.div>
  );
}
