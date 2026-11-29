import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Sparkles,
  Lock,
  CheckCircle2,
  BookOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Course, CourseSection, LessonKitResource } from "@/types";
import { gradeLabels } from "@/constants";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";
import LessonVideoPlayer from "@/components/resources/LessonVideoPlayer";
import LessonMaterialsAccordion from "@/components/resources/LessonMaterialsAccordion";
import CourseUpsellBanner from "@/components/resources/CourseUpsellBanner";
import { checkStudentSectionAccess } from "@/lib/student/access";
import {
  getPublicFreeLessonPreview,
  getStudentLessonContent,
} from "@/lib/student/lesson-content";

interface LessonResourcePageProps {
  params: Promise<{
    track: string;
    unitNumber: string;
    lessonNumber: string;
  }>;
}

export const dynamic = "force-dynamic";

/**
 * Generate dynamic SEO metadata for the Lesson Kit page
 */
export async function generateMetadata({
  params,
}: LessonResourcePageProps): Promise<Metadata> {
  const { track, unitNumber, lessonNumber } = await params;
  const normalizedTrack = track?.toLowerCase();

  if (normalizedTrack !== "general" && normalizedTrack !== "languages") {
    return {
      title: "المصدر غير موجود | م. زياد السيد",
    };
  }

  const unitNum = parseInt(unitNumber, 10);
  const lessonNum = parseInt(lessonNumber, 10);

  if (isNaN(unitNum) || isNaN(lessonNum) || unitNum < 1 || lessonNum < 1) {
    return {
      title: "المصدر غير موجود | م. زياد السيد",
    };
  }

  try {
    const supabase = await createClient();

    // 1. Fetch course
    const { data: course } = await supabase
      .from("courses")
      .select("id")
      .eq("track", normalizedTrack)
      .eq("is_published", true)
      .maybeSingle();

    if (!course) {
      return { title: "المصدر غير موجود | م. زياد السيد" };
    }

    // 2. Fetch section
    const { data: section } = await supabase
      .from("course_sections")
      .select("id, title")
      .eq("course_id", course.id)
      .eq("position", unitNum)
      .maybeSingle();

    if (!section) {
      return { title: "المصدر غير موجود | م. زياد السيد" };
    }

    // 3. Fetch lesson title
    const { data: lesson } = await supabase
      .from("lessons")
      .select("title")
      .eq("section_id", section.id)
      .eq("lesson_number", lessonNum)
      .eq("is_published", true)
      .maybeSingle();

    if (!lesson) {
      return { title: "المصدر غير موجود | م. زياد السيد" };
    }

    const isArabic = normalizedTrack === "general";
    const title = isArabic
      ? `${lesson.title} - الوحدة ${unitNum} | م. زياد السيد`
      : `${lesson.title} - Unit ${unitNum} | Eng. Ziad El-Sayed`;

    const description = isArabic
      ? `حقيبة ومصادر درس ${lesson.title} - شرح بالفيديو ومذكرات PDF وأسئلة تفاعلية مع م. زياد السيد.`
      : `Lesson resources for ${lesson.title} - video lectures, PDF notes, and interactive practice with Eng. Ziad El-Sayed.`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        locale: isArabic ? "ar_EG" : "en_US",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
      },
    };
  } catch {
    return {
      title: "حقيبة الدرس التعليمية | م. زياد السيد",
    };
  }
}

export default async function LessonResourcePage({
  params,
}: LessonResourcePageProps) {
  const { track, unitNumber, lessonNumber } = await params;
  const normalizedTrack = track?.toLowerCase();

  // Validate track
  if (normalizedTrack !== "general" && normalizedTrack !== "languages") {
    notFound();
  }

  // Validate unit and lesson numbers
  const unitNum = parseInt(unitNumber, 10);
  const lessonNum = parseInt(lessonNumber, 10);

  if (isNaN(unitNum) || isNaN(lessonNum) || unitNum < 1 || lessonNum < 1) {
    notFound();
  }

  const supabase = await createClient();

  // 1. Fetch Course by track
  const { data: courseData, error: courseError } = await supabase
    .from("courses")
    .select(
      "id, title, slug, description, subject, grade, track, price, thumbnail_url, is_published"
    )
    .eq("track", normalizedTrack)
    .eq("is_published", true)
    .maybeSingle();

  if (courseError || !courseData) {
    notFound();
  }

  const course = courseData as Course;

  // 2. Fetch Course Section (Unit)
  const { data: sectionData, error: sectionError } = await supabase
    .from("course_sections")
    .select("id, course_id, title, description, position, created_at, is_free")
    .eq("course_id", course.id)
    .eq("position", unitNum)
    .maybeSingle();

  if (sectionError || !sectionData) {
    notFound();
  }

  const section = sectionData as CourseSection;
  const isFreeUnit = Boolean(section.is_free);

  // 3. Fetch Lesson Public Metadata
  const { data: lessonData, error: lessonError } = await supabase
    .from("lessons")
    .select(
      "id, course_id, section_id, title, description, lesson_number, is_published"
    )
    .eq("course_id", course.id)
    .eq("section_id", section.id)
    .eq("lesson_number", lessonNum)
    .eq("is_published", true)
    .maybeSingle();

  if (lessonError || !lessonData) {
    notFound();
  }

  const lesson = lessonData as LessonKitResource;

  // 4. Check user authentication and server-side subscription access
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isAuthenticated = Boolean(user);

  let hasAccess = false;
  if (user) {
    const accessCheck = await checkStudentSectionAccess(
      supabase,
      user.id,
      section.id
    );
    hasAccess = accessCheck.hasAccess;
  }

  // Fetch video URLs via the secure resolver:
  // - Authenticated/entitled users use getStudentLessonContent (with pre-migration fallback only when hasAccess)
  // - Anonymous free-unit visitors on /resources use getPublicFreeLessonPreview (strictly is_free = true)
  let explanationVideoUrl: string | null = null;
  let solutionVideoUrl: string | null = null;

  if (hasAccess) {
    try {
      const lessonContent = await getStudentLessonContent(supabase, lesson.id, {
        allowLegacyFallback: true,
      });
      explanationVideoUrl = lessonContent.explanationVideo.isAvailable
        ? lessonContent.explanationVideo.videoUrl
        : null;
      solutionVideoUrl = lessonContent.solutionVideo.isAvailable
        ? lessonContent.solutionVideo.videoUrl
        : null;
    } catch {
      // Handled gracefully if access is restricted
    }
  } else if (isFreeUnit) {
    try {
      const preview = await getPublicFreeLessonPreview(
        supabase,
        lesson.id,
        isFreeUnit
      );
      explanationVideoUrl = preview.explanationVideoUrl;
      solutionVideoUrl = preview.solutionVideoUrl;
    } catch {
      // Handled gracefully if access is restricted
    }
  }

  const isArabic = normalizedTrack === "general";
  const dir = isArabic ? "rtl" : "ltr";
  const currentPath = `/resources/${normalizedTrack}/${unitNum}/${lessonNum}`;
  const BreadcrumbArrow = isArabic ? ChevronLeft : ChevronRight;

  const trackName = isArabic ? "عام عربي" : "Languages";
  const gradeText = isArabic
    ? (gradeLabels as Record<string, string>)[course.grade] || course.grade || "2 ثانوي"
    : "Grade 2";

  return (
    <div
      dir={dir}
      lang={isArabic ? "ar" : "en"}
      className="min-h-screen bg-[#0B101B] text-[#F0FDF4] font-sans selection:bg-[#2ECE95]/30 selection:text-white flex flex-col justify-between"
    >
      <div>
        {/* Exact main website Header component */}
        <Navbar />

        <main className="pt-28 sm:pt-36 pb-20 sm:pb-28">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            {/* Top Header: Breadcrumbs & Prominent Lesson Title */}
            <div className="pb-6 border-b border-white/10 space-y-3.5">
              {/* Breadcrumb Navigation */}
              <nav
                aria-label={isArabic ? "مسار التصفح" : "Breadcrumbs"}
                className="flex items-center gap-2 text-xs sm:text-sm text-white/50 flex-wrap"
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
                  href={`/courses/${course.slug}`}
                  className="hover:text-primary transition-colors duration-200 truncate max-w-[200px]"
                >
                  {trackName}
                </Link>
                <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
                <span className="text-white/70 truncate max-w-[180px]">
                  {isArabic ? `الوحدة ${unitNum}` : `Unit ${unitNum}`}
                </span>
                <BreadcrumbArrow className="w-3.5 h-3.5 text-white/30" />
                <span className="text-primary font-semibold">
                  {isArabic ? `الدرس ${lessonNum}` : `Lesson ${lessonNum}`}
                </span>
              </nav>

              {/* Title and Badges Row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-primary text-xs sm:text-sm font-bold tracking-wide">
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isArabic
                        ? `حقيبة الدرس التعليمية • الدرس ${lessonNum}`
                        : `Lesson Kit • Lesson ${lessonNum}`}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-snug">
                    {lesson.title}
                  </h1>
                </div>

                {/* Status Badges */}
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-primary text-[#0B101B] shadow-[0_0_15px_rgba(46,206,149,0.25)]">
                    <GraduationCap className="w-3.5 h-3.5" />
                    {gradeText}
                  </span>

                  <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-medium bg-white/5 text-white/90 border border-white/10">
                    {trackName}
                  </span>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#182338] text-primary border border-primary/25">
                    <BookOpen className="w-3.5 h-3.5" />
                    {isArabic
                      ? `الوحدة ${unitNum}: ${section.title}`
                      : `Unit ${unitNum}: ${section.title}`}
                  </span>

                  {isFreeUnit ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isArabic ? "وحدة مجانية مفتوحة" : "Free Open Unit"}
                    </span>
                  ) : hasAccess ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {isArabic ? "متاح باشتراكك" : "Unlocked by Subscription"}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      <Lock className="w-3.5 h-3.5" />
                      {isArabic ? "وحدة المشتركين" : "Subscribers Unit"}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Main Two-Column Layout (Matching JavaScript Mastery Reference) */}
            {/* The outer grid is dir="ltr" on desktop so Left Column is physically on the LEFT */}
            <div
              dir="ltr"
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start"
            >
              {/* LEFT COLUMN: Video and Lesson Details (approx 48-50% width -> lg:col-span-6) */}
              <div
                dir={dir}
                className="lg:col-span-6 flex flex-col gap-6 sm:gap-7 w-full"
              >
                {/* 1. Main Explanation Video */}
                <LessonVideoPlayer
                  title={isArabic ? "فيديو الشرح الأساسي" : "Main Lecture Video"}
                  subtitle={
                    isArabic
                      ? "شرح مفاهيم وقواعد الدرس خطوة بخطوة بالصوت والصورة"
                      : "Comprehensive step-by-step lecture covering key concepts"
                  }
                  videoUrl={explanationVideoUrl}
                  isFreeUnit={isFreeUnit}
                  hasAccess={hasAccess}
                  isArabic={isArabic}
                  courseSlug={course.slug}
                />

                {/* 2. Lesson Details Block */}
                <div className="bg-[#111727] rounded-xl border border-white/10 p-5 sm:p-6 space-y-3 shadow-lg">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                      <Sparkles className="w-3.5 h-3.5" />
                      {isArabic ? `الدرس ${lessonNum}` : `Lesson ${lessonNum}`}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white/5 text-white/80 border border-white/10">
                      <BookOpen className="w-3.5 h-3.5 text-primary" />
                      {isArabic
                        ? `الوحدة ${unitNum}: ${section.title}`
                        : `Unit ${unitNum}: ${section.title}`}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-white/5 text-white/70 border border-white/10">
                      {trackName}
                    </span>
                  </div>

                  <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    {lesson.title}
                  </h2>

                  <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
                    {lesson.description ||
                      (isArabic
                        ? "شرح تطبيقي مبسط لمفاهيم الدرس المقررة، يشمل التطبيق العملي، حل التدريبات ونماذج الامتحانات مع م. زياد السيد."
                        : "Practical step-by-step lecture covering curriculum concepts, hands-on practice, and exam problem walkthroughs.")}
                  </p>
                </div>

                {/* 3. Question Solving Video */}
                <LessonVideoPlayer
                  title={
                    isArabic
                      ? "فيديو حل التمارين والأسئلة"
                      : "Problem-Solving Video"
                  }
                  subtitle={
                    isArabic
                      ? "حل نماذج أسئلة الامتحانات وتطبيقات عملية متدرجة على الدرس"
                      : "Practical exam problem walkthroughs and exercise solutions"
                  }
                  videoUrl={solutionVideoUrl}
                  isFreeUnit={isFreeUnit}
                  hasAccess={hasAccess}
                  isArabic={isArabic}
                  courseSlug={course.slug}
                />
              </div>

              {/* RIGHT COLUMN: Lesson Materials (approx 50-52% width -> lg:col-span-6) */}
              <div
                dir={dir}
                className="lg:col-span-6 flex flex-col gap-3.5 w-full"
              >
                {/* Small Section Heading */}
                <div className="flex items-center justify-between pb-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-primary" />
                    <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white/60">
                      {isArabic ? "مواد ومصادر الدرس" : "LESSON MATERIALS"}
                    </h2>
                  </div>
                  <span className="text-xs text-white/40 font-mono">
                    4 {isArabic ? "أقسام" : "items"}
                  </span>
                </div>

                {/* Stacked Accordion Rows */}
                <LessonMaterialsAccordion
                  isArabic={isArabic}
                  courseSlug={course.slug}
                  isFreeUnit={isFreeUnit}
                  hasAccess={hasAccess}
                  isAuthenticated={isAuthenticated}
                  returnUrl={currentPath}
                />
              </div>
            </div>

            {/* Complete Course Upsell Banner */}
            <div className="pt-4">
              <CourseUpsellBanner
                isArabic={isArabic}
                courseTitle={course.title}
                courseSlug={course.slug}
                coursePrice={course.price}
              />
            </div>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}
