"use client";

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Target } from "lucide-react";
import { CourseOutcome } from "@/types";

interface CourseOutcomesProps {
  outcomes: CourseOutcome[];
}

export default function CourseOutcomes({ outcomes }: CourseOutcomesProps) {
  // If no outcomes exist, hide the section gracefully
  if (!outcomes || outcomes.length === 0) {
    return null;
  }

  // Sort by position
  const sortedOutcomes = [...outcomes].sort((a, b) => a.position - b.position);

  return (
    <section aria-labelledby="outcomes-heading" className="w-full">
      <div className="bg-[#111727] rounded-3xl border border-white/10 p-6 sm:p-8 lg:p-10 shadow-xl relative overflow-hidden text-right">
        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-primary/5 blur-[90px] rounded-full pointer-events-none" />

        {/* Section Header */}
        <div className="flex items-center gap-3 mb-6 sm:mb-8">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h2
              id="outcomes-heading"
              className="text-xl sm:text-2xl font-black text-white tracking-tight"
            >
              هتتعلم إيه في الكورس؟
            </h2>
            <p className="text-xs sm:text-sm text-white/60 mt-0.5">
              أهم المهارات والمفاهيم التي ستكتسبها بنهاية هذا الكورس
            </p>
          </div>
        </div>

        {/* Outcomes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {sortedOutcomes.map((outcome, idx) => (
            <motion.div
              key={outcome.id || idx}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              className="flex items-start gap-3 p-4 rounded-2xl bg-[#0D1322] border border-white/5 hover:border-primary/30 transition-all duration-200 group"
            >
              <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-0.5 group-hover:bg-primary group-hover:text-[#0B101B] transition-colors duration-200">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <span className="text-sm sm:text-base text-white/90 leading-relaxed font-medium">
                {outcome.title}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

