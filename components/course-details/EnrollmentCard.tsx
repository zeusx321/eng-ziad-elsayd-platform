"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CreditCard,
  Calendar,
  BookOpen,
  Info,
  Clock,
} from "lucide-react";
import { Course, CoursePlan } from "@/types";
import {
  getPlanBillingLabel,
  isFullTermPlan,
  sortCoursePlans,
} from "@/lib/courses/plan-utils";

export { getPlanBillingLabel, isFullTermPlan, sortCoursePlans };

interface EnrollmentCardProps {
  course: Course;
  plans: CoursePlan[];
}

export default function EnrollmentCard({ course, plans }: EnrollmentCardProps) {
  // Display only 'unit' and 'term' plans (ignore legacy 'monthly'), sorted in order:
  // Unit 1 -> Unit 2 -> Unit 3 -> Unit 4 -> Full term
  const sortedPlans = React.useMemo(() => {
    const valid = (plans || []).filter((p) => {
      const period = p.billing_period?.trim().toLowerCase();
      return period === "unit" || period === "term";
    });
    return sortCoursePlans(valid);
  }, [plans]);

  // Manage selected plan state
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    sortedPlans.length > 0 ? sortedPlans[0].id : ""
  );

  const activePlanId =
    selectedPlanId && sortedPlans.some((p) => p.id === selectedPlanId)
      ? selectedPlanId
      : sortedPlans[0]?.id || "";

  const selectedPlan =
    sortedPlans.find((p) => p.id === activePlanId) || sortedPlans[0];

  const isAvailable = Boolean(selectedPlan?.is_available);

  const getTermLabel = (term: number | string | undefined) => {
    const t = Number(term);
    if (t === 2) return "الترم الثاني";
    return "الترم الأول";
  };

  // Determine current active display price
  const displayPrice = selectedPlan
    ? selectedPlan.price
    : typeof course.price === "number"
    ? course.price
    : Number(course.price) || 0;

  const hasPlans = sortedPlans && sortedPlans.length > 0;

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
        <span className="text-xs text-white/60 font-medium">سعر الكورس</span>
        <div className="flex items-baseline justify-between mt-1.5 flex-wrap gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl sm:text-4xl font-black text-primary">
              {displayPrice.toLocaleString("ar-EG")}
            </span>
            <span className="text-sm font-semibold text-white/70">جنيه مصري</span>
          </div>

          {selectedPlan && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {isFullTermPlan(selectedPlan) && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/30 font-bold">
                  الأوفر
                </span>
              )}
              <span className="text-xs px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                {getPlanBillingLabel(selectedPlan)}
              </span>
            </div>
          )}
        </div>
      </div>

      {hasPlans ? (
        <div className="mt-5 space-y-5">
          {/* Plan Selector (if multiple plans exist) */}
          {sortedPlans.length > 1 && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-white/70">
                اختر خطة الاشتراك المناسبة:
              </label>
              <div className="grid grid-cols-1 gap-2">
                {sortedPlans.map((plan) => {
                  const isSelected = plan.id === activePlanId;
                  const label = getPlanBillingLabel(plan);
                  const isFullTerm = isFullTermPlan(plan);

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`w-full p-3.5 rounded-xl border text-right transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? "bg-primary/15 border-primary shadow-[0_0_15px_rgba(46,206,149,0.15)] text-white"
                          : isFullTerm
                          ? "bg-[#141C2E] border-primary/30 hover:border-primary/50 text-white/85 hover:text-white"
                          : "bg-white/5 border-white/10 hover:border-white/20 text-white/70 hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "border-primary bg-primary text-[#0B101B]"
                              : "border-white/30"
                          }`}
                        >
                          {isSelected && (
                            <div className="w-2 h-2 rounded-full bg-[#0B101B]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-white truncate">
                              {label}
                            </span>
                            {isFullTerm && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-primary/20 text-primary border border-primary/30 shrink-0">
                                الأوفر
                              </span>
                            )}
                          </div>
                          {typeof plan.lesson_count === "number" &&
                            plan.lesson_count > 0 && (
                              <div className="text-[11px] text-white/50 mt-0.5">
                                {plan.lesson_count} حصة متضمنة
                              </div>
                            )}
                        </div>
                      </div>

                      <div className="text-sm font-black text-primary shrink-0">
                        {plan.price.toLocaleString("ar-EG")} ج.م
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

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
                {selectedPlan?.lesson_count && selectedPlan.lesson_count > 0
                  ? `يتضمن ${selectedPlan.lesson_count} حصة دراسية`
                  : isFullTermPlan(selectedPlan)
                  ? "إمكانية الوصول لجميع حصص المنهج بالكامل"
                  : "إمكانية الوصول لجميع حصص الخطة"}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs sm:text-sm text-white/85">
              <div className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-primary shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <span>
                الفصل الدراسي: {getTermLabel(selectedPlan?.term)}
                {selectedPlan?.academic_year ? ` (${selectedPlan.academic_year})` : ""}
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
            <button
              type="button"
              disabled={!isAvailable}
              aria-disabled={!isAvailable}
              className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 select-none transition-all duration-200 ${
                isAvailable
                  ? "bg-primary text-[#0B101B] hover:bg-[#28b885] cursor-pointer shadow-[0_0_20px_rgba(46,206,149,0.25)] active:scale-[0.99]"
                  : "bg-white/10 text-white/50 border border-white/10 cursor-not-allowed opacity-90"
              }`}
            >
              <CreditCard className="w-4 h-4 text-white/40" />
              <span>
                {isAvailable ? "اشترك الآن" : "الاشتراك متاح قريبًا"}
              </span>
            </button>

            {/* Coming Soon Notice */}
            {!isAvailable ? (
              <div className="flex items-start gap-2.5 mt-3.5 p-3.5 rounded-2xl bg-primary/10 border border-primary/20 text-xs text-white/80 leading-relaxed">
                <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-primary block mb-0.5">
                    الاشتراك يفتح قريبًا
                  </span>
                  <span>
                    سيتم فتح باب الاشتراك وتفعيل الدفع الإلكتروني لهذه الخطة قريبًا جدًا. يمكنك الآن استعراض الخطط والاطلاع على تفاصيل الوحدات والأسعار.
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] sm:text-xs text-white/60 leading-relaxed">
                <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  بوابة الدفع الإلكتروني قيد التجهيز حالياً. سيتم إتاحة الدفع قريباً.
                </span>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Empty State when no plans are in DB */
        <div className="mt-5 space-y-4">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-center space-y-2">
            <div className="w-10 h-10 mx-auto rounded-full bg-white/10 flex items-center justify-center text-white/60">
              <Clock className="w-5 h-5" />
            </div>
            <h4 className="text-sm font-bold text-white">الاشتراك غير متاح حالياً</h4>
            <p className="text-xs text-white/50 leading-relaxed">
              لم يتم تفعيل خطط الاشتراك لهذا الكورس حتى الآن. يرجى متابعتنا لاحقاً لمعرفة موعد بدء التسجيل.
            </p>
          </div>

          <button
            type="button"
            disabled
            aria-disabled="true"
            className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-white/5 text-white/40 border border-white/10 cursor-not-allowed text-center select-none"
          >
            الاشتراك مغلق
          </button>
        </div>
      )}
    </motion.div>
  );
}
