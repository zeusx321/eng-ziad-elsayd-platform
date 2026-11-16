"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { ChevronLeft, BookOpen, Sparkles, GraduationCap } from "lucide-react";
import { Course } from "@/types";
import { gradeLabels, trackLabels } from "@/constants";

interface CourseHeroProps {
  course: Course;
  lessonsCount: number;
}

export default function CourseHero({ course, lessonsCount }: CourseHeroProps) {
  const gradeText =
    (gradeLabels as Record<string, string>)[course.grade] ||
    course.grade ||
    "2 ثانوي";

  const trackText =
    (trackLabels as Record<string, string>)[course.track] ||
    course.track ||
    "عام عربي";

  const priceText =
    typeof course.price === "number"
      ? course.price.toLocaleString("ar-EG")
      : course.price;

  return (
    <section className="relative pt-28 sm:pt-32 pb-12 sm:pb-16 overflow-hidden">
      {/* Background ambient lighting */}
      <div
        className="absolute top-1/4 -right-20 w-[450px] h-[450px] bg-primary/10 blur-[150px] rounded-full pointer-events-none -z-10"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-0 -left-20 w-[400px] h-[400px] bg-primary/5 blur-[160px] rounded-full pointer-events-none -z-10"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10">
        {/* Breadcrumb Navigation */}
        <motion.nav
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          aria-label="مسار التصفح"
          className="flex items-center gap-2 text-xs sm:text-sm text-white/50 mb-6 sm:mb-8 flex-wrap"
        >
          <Link
            href="/"
            className="hover:text-primary transition-colors duration-200"
          >
            الرئيسية
          </Link>
          <ChevronLeft className="w-3.5 h-3.5 text-white/30" />
          <Link
            href="/courses"
            className="hover:text-primary transition-colors duration-200"
          >
            الكورسات
          </Link>
          <ChevronLeft className="w-3.5 h-3.5 text-white/30" />
          <span className="text-white font-medium truncate max-w-[240px] sm:max-w-md">
            {course.title}
          </span>
        </motion.nav>

        {/* 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Right Column (Course Info) */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="lg:col-span-7 flex flex-col items-start text-right"
          >
            {/* Badges */}
            <div className="flex items-center gap-2.5 flex-wrap mb-4">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-primary text-[#0B101B] shadow-[0_0_15px_rgba(46,206,149,0.25)]">
                <GraduationCap className="w-4 h-4" />
                {gradeText}
              </span>

              <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-[#111727] text-white/90 border border-white/10 backdrop-blur-md">
                {trackText}
              </span>

              {course.subject && (
                <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-white/5 text-primary border border-primary/20">
                  <Sparkles className="w-3.5 h-3.5" />
                  مادة البرمجة
                </span>
              )}
            </div>

            {/* Course Title */}
            <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-black text-white leading-tight sm:leading-snug tracking-tight mb-4">
              {course.title}
            </h1>

            {/* Description */}
            <p className="text-base sm:text-lg text-white/75 leading-relaxed mb-6 sm:mb-8 max-w-2xl">
              {course.description ||
                "شرح متكامل ومبسط للمنهج الدراسي مع تدريبات عملية وتطبيقات برمجية خطوة بخطوة."}
            </p>

            {/* Stats Row */}
            <div className="flex items-center gap-4 sm:gap-6 flex-wrap pt-4 border-t border-white/10 w-full">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-white/50">إجمالي الحصص</div>
                  <div className="text-base sm:text-lg font-bold text-white">
                    {lessonsCount > 0 ? `${lessonsCount} حصة` : "محتوى مستمر"}
                  </div>
                </div>
              </div>

              <div className="h-8 w-px bg-white/10 hidden sm:block" />

              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#2ECE95]">
                  <span className="text-sm font-bold">ج.م</span>
                </div>
                <div>
                  <div className="text-xs text-white/50">سعر الاشتراك</div>
                  <div className="text-base sm:text-lg font-bold text-primary">
                    {priceText} جنيه
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Left Column (Course Visual Thumbnail) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
            className="lg:col-span-5 w-full"
          >
            <div className="relative rounded-3xl overflow-hidden bg-[#111727] border border-white/10 shadow-2xl group aspect-[16/10] sm:aspect-[16/9] lg:aspect-[4/3] flex items-center justify-center">
              {course.thumbnail_url ? (
                <Image
                  src={course.thumbnail_url}
                  alt={course.title}
                  fill
                  priority
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center overflow-hidden">
                  {/* Subtle dark gradient and grid */}
                  <div className="absolute inset-0 bg-gradient-to-tr from-[#0B101B] via-[#111727] to-[#0A261D] opacity-90" />
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#2ECE95_1px,transparent_1px)] [background-size:16px_16px]" />

                  {/* Logo Centerpiece */}
                  <div className="relative z-10 w-24 h-24 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center p-4 backdrop-blur-md shadow-xl mb-4 group-hover:scale-110 transition-transform duration-300">
                    <Image
                      src="/images/logo.png"
                      alt="منصة م. زياد السيد"
                      width={64}
                      height={64}
                      priority
                      className="object-contain brightness-125"
                    />
                  </div>

                  <div className="relative z-10">
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary/20 text-primary border border-primary/30">
                      كورس تفاعلي
                    </span>
                    <h3 className="text-lg sm:text-xl font-bold text-white mt-2">
                      {course.title.split("-")[0].trim()}
                    </h3>
                  </div>
                </div>
              )}

              {/* Subtle inner border glow */}
              <div className="absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/10 pointer-events-none" />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

