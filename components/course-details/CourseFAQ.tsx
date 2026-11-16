"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HelpCircle, ChevronDown } from "lucide-react";
import { faqQuestions } from "@/constants";

interface FAQItem {
  id?: number;
  question: string;
  answer: string;
}

export default function CourseFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleIndex = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  // We display the relevant platform FAQ questions
  const questions: FAQItem[] = (faqQuestions as FAQItem[]) || [];

  return (
    <section aria-labelledby="faq-heading" className="w-full">
      <div className="bg-[#111727] rounded-3xl border border-white/10 p-6 sm:p-8 lg:p-10 shadow-xl relative overflow-hidden text-right">
        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 blur-[90px] rounded-full pointer-events-none" />

        {/* Section Header */}
        <div className="flex items-center gap-3 mb-6 sm:mb-8 pb-5 border-b border-white/10">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h2
              id="faq-heading"
              className="text-xl sm:text-2xl font-black text-white tracking-tight"
            >
              الأسئلة الشائعة
            </h2>
            <p className="text-xs sm:text-sm text-white/60 mt-0.5">
              إجابات سريعة على أهم استفسارات الطلاب قبل البدء
            </p>
          </div>
        </div>

        {/* FAQ Accordion List */}
        <div className="space-y-3">
          {questions.map((item, idx) => {
            const isOpen = openIndex === idx;

            return (
              <div
                key={item.id || idx}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isOpen
                    ? "bg-[#0D1322] border-primary/40 shadow-[0_0_20px_rgba(46,206,149,0.06)]"
                    : "bg-[#0D1322]/60 border-white/10 hover:border-white/20"
                }`}
              >
                {/* Header */}
                <button
                  type="button"
                  onClick={() => toggleIndex(idx)}
                  className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-right cursor-pointer select-none"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm sm:text-base font-bold text-white leading-snug">
                    {item.question}
                  </span>

                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-transform duration-300 ${
                      isOpen
                        ? "rotate-180 text-primary bg-primary/10"
                        : "text-white/40"
                    }`}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </button>

                {/* Content */}
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1 text-xs sm:text-sm text-white/75 leading-relaxed border-t border-white/5">
                        {item.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

