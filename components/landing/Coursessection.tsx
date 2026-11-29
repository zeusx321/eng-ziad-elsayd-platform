"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { AlertCircle, BookOpen, Loader2, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import CourseCard from "@/components/ui/CourseCard";
import { Course } from "@/types";

type FetchStatus = "loading" | "success" | "error";

export default function CoursesSection() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [status, setStatus] = useState<FetchStatus>("loading");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function fetchCourses() {
      setStatus("loading");
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("courses")
          .select("id, title, slug, grade, track, price, thumbnail_url")
          .eq("is_published", true)
          .order("created_at", { ascending: false });

        if (!isMounted) return;

        if (error) {
          setCourses([]);
          setStatus("error");
          return;
        }

        setCourses((data as Course[]) ?? []);
        setStatus("success");
      } catch {
        if (!isMounted) return;
        setCourses([]);
        setStatus("error");
      }
    }

    fetchCourses();
    return () => {
      isMounted = false;
    };
  }, [retryCount]);

  const handleRetry = useCallback(() => {
    setRetryCount((prev) => prev + 1);
  }, []);

  return (
    <section
      id="courses"
      dir="rtl"
      className="relative py-12 sm:py-18 lg:py-24 bg-[#0B101B] text-[#F0FDF4] overflow-hidden select-none"
    >
      {/* Background ambient glow */}
      <div
        className="absolute top-1/3 right-10 w-[500px] h-[500px] bg-primary/5 blur-[140px] rounded-full pointer-events-none z-0"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-10 left-10 w-[400px] h-[400px] bg-primary/5 blur-[120px] rounded-full pointer-events-none z-0"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-10 lg:px-12">
        {/* Header Section */}
        <motion.div
          className="max-w-3xl mb-10 sm:mb-14 flex flex-col items-start gap-4 text-right"
          initial={{ opacity: 0, y: -30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-tight text-right">
            اختار الكورس <span className="text-primary inline-block">اللي يناسبك.</span>
          </h2>

          <p className="text-white/70 text-base sm:text-lg lg:text-xl font-normal leading-relaxed max-w-2xl text-right">
            ابدأ من مستواك، واتعلم خطوة بخطوة من خلال دروس عملية وتمارين تساعدك تثبت اللي اتعلمته.
          </p>
        </motion.div>

        {/* Loading State */}
        {status === "loading" && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center gap-4 py-16 px-6 rounded-3xl bg-[#111727]/60 border border-white/10 text-center"
          >
            <Loader2 className="w-8 h-8 text-[#2ECE95] animate-spin" aria-hidden="true" />
            <p className="text-white/80 text-base sm:text-lg font-medium">
              جاري تحميل الكورسات...
            </p>
          </div>
        )}

        {/* Error State */}
        {status === "error" && (
          <div
            role="alert"
            className="max-w-lg mx-auto py-10 px-6 rounded-3xl bg-[#111727]/80 border border-red-500/25 text-center flex flex-col items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-red-300 text-sm sm:text-base font-medium">
              تعذر تحميل الكورسات. حاول مرة أخرى.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#2ECE95] hover:bg-[#2ECE95]/90 text-[#0B101B] font-bold text-sm transition-all duration-200 cursor-pointer active:scale-95"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        )}

        {/* Empty State */}
        {status === "success" && courses.length === 0 && (
          <div className="max-w-lg mx-auto py-12 px-6 rounded-3xl bg-[#111727]/60 border border-white/10 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#2ECE95]">
              <BookOpen className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-white/80 text-base sm:text-lg font-medium">
              لا توجد كورسات متاحة حاليًا.
            </p>
          </div>
        )}

        {/* Courses Grid */}
        {status === "success" && courses.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 items-stretch">
            {courses.map((course, idx) => (
              <CourseCard key={course.id} course={course} idx={idx} />
            ))}
          </div>
        )}

        {/* Global Action Button */}
        <motion.div
          className="mt-12 sm:mt-16 text-center"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <Link
            href="/courses"
            className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-full bg-primary hover:bg-primary/90 text-background font-bold text-base sm:text-lg shadow-lg shadow-[#2ECE95]/20 hover:shadow-[#2ECE95]/35 hover:scale-105 active:scale-95 transition-all duration-300"
          >
            <span>كل الكورسات</span>
            <Image
              src="/images/chevron.png"
              alt="أسهم"
              width={18}
              height={18}
              className="rotate-90 invert"
            />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
