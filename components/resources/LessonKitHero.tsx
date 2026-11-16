"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Sparkles,
  Lock,
  CheckCircle2,
  BookOpen,
} from "lucide-react";

interface LessonKitHeroProps {
  isArabic: boolean;
  trackName: string;
  gradeText: string;
  unitNumber: number;
  unitTitle: string;
  lessonNumber: number;
  lessonTitle: string;
  isFreeUnit: boolean;
  courseSlug: string;
}

export default function LessonKitHero({
  isArabic,
  trackName,
  gradeText,
  unitNumber,
  unitTitle,
  lessonNumber,
  lessonTitle,
  isFreeUnit,
  courseSlug,
}: LessonKitHeroProps) {
  const BreadcrumbArrow = isArabic ? ChevronLeft : ChevronRight;

  return (
    <section className="relative pt-28 sm:pt-32 pb-8 sm:pb-12 overflow-hidden">
      {/* Background ambient lighting */}
      <div
        className="absolute top-1/4 -right-24 w-[450px] h-[450px] bg-primary/10 blur-[150px] rounded-full pointer-events-none -z-10"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-0 -left-20 w-[400px] h-[400px] bg-primary/5 blur-[160px] rounded-full pointer-events-none -z-10"
        aria-hidden="true"
      />

      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Breadcrumb Navigation */}
        <motion.nav
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          aria-label={isArabic ? "مسار التصفح" : "Breadcrumbs"}
          className="flex items-center gap-2 text-xs sm:text-sm text-white/50 mb-6 flex-wrap"
        >
          <Link
            href="/"
            className="hover:text-primary transition-colors duration-200"
          >
            {isArabic ? "الرئيسية" : "Home"}
          </Link>
          <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
          <Link
            href="/courses"
            className="hover:text-primary transition-colors duration-200"
          >
            {isArabic ? "الكورسات" : "Courses"}
          </Link>
          <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
          <Link
            href={`/courses/${courseSlug}`}
            className="hover:text-primary transition-colors duration-200 truncate max-w-[180px] sm:max-w-xs"
          >
            {trackName}
          </Link>
          <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
          <span className="text-white font-medium truncate max-w-[200px] sm:max-w-sm">
            {isArabic ? `الوحدة ${unitNumber}` : `Unit ${unitNumber}`}
          </span>
          <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
          <span className="text-primary font-semibold">
            {isArabic ? `الدرس ${lessonNumber}` : `Lesson ${lessonNumber}`}
          </span>
        </motion.nav>

        {/* Hero Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="bg-[#111727] rounded-3xl border border-white/10 p-6 sm:p-9 shadow-2xl relative overflow-hidden"
        >
          {/* Subtle Accent Glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 blur-[90px] rounded-full pointer-events-none" />

          {/* Top Badges */}
          <div className="flex items-center gap-2.5 flex-wrap mb-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-primary text-[#0B101B] shadow-[0_0_15px_rgba(46,206,149,0.25)]">
              <GraduationCap className="w-3.5 h-3.5" />
              {gradeText}
            </span>

            <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white/5 text-white/90 border border-white/10">
              {trackName}
            </span>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#182338] text-primary border border-primary/25">
              <BookOpen className="w-3.5 h-3.5" />
              {isArabic ? `الوحدة ${unitNumber}: ${unitTitle}` : `Unit ${unitNumber}: ${unitTitle}`}
            </span>

            {isFreeUnit ? (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isArabic ? "وحدة مجانية مفتوحة" : "Free Open Unit"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Lock className="w-3.5 h-3.5" />
                {isArabic ? "وحدة المشتركين" : "Subscribers Unit"}
              </span>
            )}
          </div>

          {/* Lesson Header */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-primary text-xs sm:text-sm font-bold tracking-wide">
              <Sparkles className="w-4 h-4" />
              <span>
                {isArabic
                  ? `حقيبة الدرس ${lessonNumber}`
                  : `Lesson ${lessonNumber} Kit`}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-snug">
              {lessonTitle}
            </h1>

            <p className="text-sm sm:text-base text-white/70 max-w-2xl leading-relaxed">
              {isArabic
                ? "جميع المصادر التعليمية الخاصة بالدرس: فيديوهات الشرح وحل التمارين، مذكرات الـ PDF، والتدريبات التفاعلية المباشرة."
                : "All educational resources for this lesson: explanation and problem-solving videos, PDF study guides, and interactive exercises."}
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

