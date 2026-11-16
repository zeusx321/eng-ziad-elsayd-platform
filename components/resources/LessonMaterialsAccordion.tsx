"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  FileQuestion,
  CheckSquare,
  Award,
  ChevronDown,
  Lock,
  LogIn,
  Clock,
  Sparkles,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface LessonMaterialsAccordionProps {
  isArabic: boolean;
  courseSlug: string;
  isFreeUnit: boolean;
  hasAccess: boolean;
  isAuthenticated: boolean;
  returnUrl: string;
}

interface AccordionSection {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  bullets: string[];
  type: "explanation_pdf" | "questions_pdf" | "practice" | "quiz";
}

export default function LessonMaterialsAccordion({
  isArabic,
  courseSlug,
  isFreeUnit,
  hasAccess,
  isAuthenticated,
  returnUrl,
}: LessonMaterialsAccordionProps) {
  const isAccessible = isFreeUnit || hasAccess;

  // Manage open accordion items (first one open by default)
  const [openItems, setOpenItems] = useState<string[]>(["explanation_pdf"]);

  const toggleItem = (id: string) => {
    setOpenItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const sections: AccordionSection[] = [
    {
      id: "explanation_pdf",
      title: isArabic ? "مذكرة شرح الدرس" : "Explanation PDF",
      subtitle: isArabic
        ? "ملخص شامل ومرتب لجميع المفاهيم والقواعد البرمجية (PDF)"
        : "Structured lecture notes & concept summary (PDF)",
      icon: FileText,
      description: isArabic
        ? "ملخص شامل ومرتب لجميع المفاهيم والقواعد البرمجية ونواتج التعلم المشروحة في هذا الدرس، بصيغة PDF عالية الجودة جاهزة للطباعة والمذاكرة."
        : "Comprehensive and structured summary of all core concepts, code syntax, and learning objectives, formatted in high-resolution PDF for study and print.",
      bullets: isArabic
        ? ["ملخص مركز لكل فكرة", "أمثلة برمجية توضيحية", "صيغة PDF عالية الجودة"]
        : ["Concise concept breakdown", "Syntax code examples", "High-resolution PDF"],
      type: "explanation_pdf",
    },
    {
      id: "questions_pdf",
      title: isArabic ? "مذكرة أسئلة الدرس" : "Questions PDF",
      subtitle: isArabic
        ? "بنك الأسئلة والتمارين ونماذج امتحانات الثانوية العامة"
        : "Curated problem sets & exam-style questions",
      icon: FileQuestion,
      description: isArabic
        ? "مجموعة مختارة من الأسئلة الموضوعية والمقالية المتدرجة في الصعوبة لتدريب الطالب على نمط أسئلة امتحانات نهاية العام والتأكد من إتقان الدرس."
        : "Carefully selected objective and conceptual questions graduated in difficulty to prepare students for final examinations.",
      bullets: isArabic
        ? ["أسئلة اختيار من متعدد", "مسائل برمجية عملية", "نماذج امتحانات وزارية"]
        : ["Multiple choice questions", "Practical coding exercises", "Standard exam patterns"],
      type: "questions_pdf",
    },
    {
      id: "practice",
      title: isArabic ? "تدرب بنفسك" : "Interactive Practice",
      subtitle: isArabic
        ? "تدريب تفاعلي فوري على أسئلة المذكرة مع تصحيح ذكي"
        : "Question-by-question practice with instant feedback",
      icon: CheckSquare,
      description: isArabic
        ? "منظومة تدريب تفاعلية تتيح لك حل الأسئلة سؤالاً بسؤال مستخرجة من مذكرة التمارين، مع تصحيح فوري وشرح خطوة بخطوة للإجابة الصحيحة."
        : "Interactive practice engine enabling students to solve questions one-by-one from the question booklet, with real-time feedback and step-by-step explanations.",
      bullets: isArabic
        ? ["تصحيح فوري لكل سؤال", "شرح تفصيلي للإجابة النموذجية", "تدريب غير محدود"]
        : ["Instant feedback per answer", "Detailed model explanations", "Unlimited retries"],
      type: "practice",
    },
    {
      id: "quiz",
      title: isArabic ? "اختبر نفسك" : "Lesson Quiz",
      subtitle: isArabic
        ? "اختبار تقييمي شامل بوقت محدد لاحتساب درجتك النهائية"
        : "Timed assessment delivering score & evaluation",
      icon: Award,
      description: isArabic
        ? "اختبار إلكتروني تقييمي يقيس استيعابك لنواتج تعلم الدرس بالكامل، مع مؤقت زمني لاختبار السرعة، واحتساب درجتك النهائية مع تحليل الأداء بعد التسليم."
        : "Comprehensive timed evaluation measuring complete lesson mastery, featuring a countdown timer, final percentage grade, and in-depth performance analysis.",
      bullets: isArabic
        ? ["مؤقت زمني للاختبار", "احتساب درجة فورية", "تقرير أداء شامل"]
        : ["Timed countdown", "Instant scoring upon submission", "Comprehensive report"],
      type: "quiz",
    },
  ];

  return (
    <div className="space-y-3 sm:space-y-3.5 w-full">
      {sections.map((section) => {
        const isOpen = openItems.includes(section.id);
        const IconComponent = section.icon;

        return (
          <div
            key={section.id}
            className={`bg-[#111727] rounded-xl border transition-all duration-200 overflow-hidden ${
              isOpen
                ? "border-primary/40 shadow-[0_0_25px_rgba(46,206,149,0.06)]"
                : "border-white/10 hover:border-white/20"
            }`}
          >
            {/* Header Accordion Trigger */}
            <button
              type="button"
              onClick={() => toggleItem(section.id)}
              aria-expanded={isOpen}
              className="w-full text-start p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-primary transition-colors"
            >
              {/* Left Side (or Start Side) */}
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isOpen
                      ? "bg-primary text-[#0B101B]"
                      : "bg-primary/10 border border-primary/20 text-primary"
                  }`}
                >
                  <IconComponent className="w-5 h-5" />
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2 truncate">
                    {section.title}
                  </h3>
                  <p className="text-xs text-white/50 truncate mt-0.5 max-w-sm sm:max-w-md">
                    {section.subtitle}
                  </p>
                </div>
              </div>

              {/* Right Side (or End Side): Status Tag & Chevron */}
              <div className="flex items-center gap-2.5 shrink-0">
                {!isAccessible ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    <Lock className="w-3 h-3" />
                    <span>{isArabic ? "مشتركين" : "Locked"}</span>
                  </span>
                ) : !isAuthenticated ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    <LogIn className="w-3 h-3" />
                    <span>{isArabic ? "تسجيل دخول" : "Sign In"}</span>
                  </span>
                ) : section.type === "practice" || section.type === "quiz" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-primary/10 text-primary border border-primary/20">
                    <Sparkles className="w-3 h-3" />
                    <span>{isArabic ? "المرحلة 2" : "Phase 2"}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-white/5 text-white/60 border border-white/10">
                    <Clock className="w-3 h-3" />
                    <span>{isArabic ? "قريبًا" : "Soon"}</span>
                  </span>
                )}

                <ChevronDown
                  className={`w-4 h-4 text-white/40 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-primary" : ""
                  }`}
                />
              </div>
            </button>

            {/* Accordion Body with Smooth Animation */}
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <div className="p-4 sm:p-5 pt-3 border-t border-white/10 bg-[#0E1526]/70 space-y-4">
                    {/* Description */}
                    <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                      {section.description}
                    </p>

                    {/* Features Bullets */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      {section.bullets.map((bullet, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 text-xs text-white/60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="truncate">{bullet}</span>
                        </div>
                      ))}
                    </div>

                    {/* Action Block Based on Auth and Access States */}
                    <div className="pt-2">
                      {!isAccessible ? (
                        /* Case 1: Locked for unsubscribed users */
                        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-300">
                            <Lock className="w-4 h-4 shrink-0" />
                            <span>
                              {isArabic
                                ? "هذا المصدر متاح حصريًا للطلاب المشتركين في الكورس"
                                : "This resource is available exclusively to subscribed students"}
                            </span>
                          </div>
                          <Link
                            href={`/courses/${courseSlug}`}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-xs transition-all shrink-0"
                          >
                            <span>
                              {isArabic ? "اشترك لفتح المصدر" : "Subscribe to Unlock"}
                            </span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      ) : !isAuthenticated ? (
                        /* Case 2: Free unit but requires login */
                        <div className="rounded-lg bg-sky-500/10 border border-sky-500/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-sky-200">
                            <LogIn className="w-4 h-4 shrink-0" />
                            <span>
                              {isArabic
                                ? "يرجى تسجيل الدخول بحسابك للوصول إلى هذا المصدر"
                                : "Please log in to access and utilize this resource"}
                            </span>
                          </div>
                          <Link
                            href={`/login?returnUrl=${encodeURIComponent(returnUrl)}`}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-xs transition-all shrink-0"
                          >
                            <span>
                              {isArabic ? "تسجيل الدخول" : "Log In to Access"}
                            </span>
                            <LogIn className="w-3 h-3" />
                          </Link>
                        </div>
                      ) : section.type === "practice" || section.type === "quiz" ? (
                        /* Case 3: Interactive Practice or Quiz in Phase 1 (Safe Coming Soon) */
                        <div className="rounded-lg bg-white/5 border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-white/70">
                            <Sparkles className="w-4 h-4 text-primary shrink-0" />
                            <span>
                              {section.type === "practice"
                                ? isArabic
                                  ? "محرك التدريب التفاعلي قيد التطوير وسيتاح في المرحلة القادمة بتصحيح فوري."
                                  : "Interactive practice engine is launching in Phase 2 with real-time feedback."
                                : isArabic
                                ? "نظام الاختبارات والتقييم قيد التجهيز مع درجات فورية وتحليل الأداء."
                                : "Graded quiz engine is launching in Phase 2 with automated scoring."}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 text-white/40 font-semibold text-xs cursor-not-allowed shrink-0 border border-white/10"
                          >
                            <Clock className="w-3 h-3" />
                            <span>
                              {section.type === "practice"
                                ? isArabic
                                  ? "بدء التدريب (قريبًا)"
                                  : "Start Practice (Soon)"
                                : isArabic
                                ? "دخول الاختبار (قريبًا)"
                                : "Take Quiz (Soon)"}
                            </span>
                          </button>
                        </div>
                      ) : (
                        /* Case 4: PDF file in preparation (Coming Soon state) */
                        <div className="rounded-lg bg-white/5 border border-white/10 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-white/70">
                            <AlertCircle className="w-4 h-4 text-primary shrink-0" />
                            <span>
                              {isArabic
                                ? "يتم تجهيز ملف الـ PDF حالياً وسيتاح للتحميل والطباعة فور اعتماده."
                                : "PDF document is currently being prepared and will be available for download soon."}
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 text-white/40 font-semibold text-xs cursor-not-allowed shrink-0 border border-white/10"
                          >
                            <Download className="w-3 h-3" />
                            <span>
                              {isArabic ? "تحميل الملف (قريبًا)" : "Download PDF (Soon)"}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

