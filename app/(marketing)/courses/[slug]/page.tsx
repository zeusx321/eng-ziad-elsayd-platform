import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  Course,
  CoursePlan,
  CourseOutcome,
  CourseSection,
  LessonPublicMeta,
  CourseReview,
} from "@/types";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";
import CourseHero from "@/components/course-details/CourseHero";
import EnrollmentCard from "@/components/course-details/EnrollmentCard";
import { sortCoursePlans } from "@/lib/courses/plan-utils";
import CourseOutcomes from "@/components/course-details/CourseOutcomes";
import CourseCurriculum from "@/components/course-details/CourseCurriculum";
import CourseReviews from "@/components/course-details/CourseReviews";
import CourseFAQ from "@/components/course-details/CourseFAQ";

interface CourseDetailsPageProps {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-dynamic";

/**
 * Generate dynamic SEO metadata for each course
 */
export async function generateMetadata({
  params,
}: CourseDetailsPageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const supabase = await createClient();
    const { data: course } = await supabase
      .from("courses")
      .select("title, description, is_published")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (!course) {
      notFound();
    }

    const title = `${course.title} | م. زياد السيد`;
    const description =
      course.description ||
      "تعلم البرمجة وحل المشكلات للثانوية العامة مع المهندس زياد السيد. شرح مبسط وتطبيقات عملية.";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "article",
        locale: "ar_EG",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
      },
    };
  } catch {
    return {
      title: "الكورسات | م. زياد السيد",
      description: "منصة المهندس زياد السيد لتعليم البرمجة للثانوية العامة.",
    };
  }
}

export default async function CourseDetailsPage({
  params,
}: CourseDetailsPageProps) {
  const { slug } = await params;

  if (!slug) {
    notFound();
  }

  const supabase = await createClient();

  // 1. Fetch Course details
  const { data: courseData, error: courseError } = await supabase
    .from("courses")
    .select(
      "id, title, slug, description, subject, grade, track, price, thumbnail_url, is_published, created_at"
    )
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (courseError || !courseData) {
    console.warn(`[CourseDetailsPage] Course not found for slug: ${slug}`);
    notFound();
  }

  const course: Course = courseData as Course;

  // 2. Fetch Course Plans
  // Fetches both available and unavailable plans for this course
  let plans: CoursePlan[] = [];
  try {
    const { data: plansData, error: plansError } = await supabase
      .from("course_plans")
      .select(
        "id, course_id, term, billing_period, unit_number, price, lesson_count, is_available, month_number, academic_year, created_at"
      )
      .eq("course_id", course.id);

    if (!plansError && plansData) {
      // Display only new 'unit' and 'term' billing types (ignore legacy 'monthly' plans)
      const validPlans = (plansData as CoursePlan[]).filter((p) => {
        const period = p.billing_period?.trim().toLowerCase();
        return period === "unit" || period === "term";
      });

      // Sort: Unit 1 -> Unit 2 -> Unit 3 -> Unit 4 -> Full Term
      plans = sortCoursePlans(validPlans);
    }
  } catch (err: unknown) {
    console.warn("[CourseDetailsPage] Fetch plans error:", err);
  }

  // 3. Fetch Course Outcomes ("هتتعلم إيه في الكورس؟")
  let outcomes: CourseOutcome[] = [];
  try {
    const { data: outcomesData, error: outcomesError } = await supabase
      .from("course_outcomes")
      .select("id, course_id, title, position, created_at")
      .eq("course_id", course.id)
      .order("position", { ascending: true });

    if (!outcomesError && outcomesData) {
      outcomes = outcomesData as CourseOutcome[];
    }
  } catch (err: unknown) {
    console.warn("[CourseDetailsPage] Fetch outcomes error:", err);
  }

  // 4. Fetch Course Sections
  let sections: CourseSection[] = [];
  try {
    const { data: sectionsData, error: sectionsError } = await supabase
      .from("course_sections")
      .select("id, course_id, title, description, position, created_at")
      .eq("course_id", course.id)
      .order("position", { ascending: true });

    if (!sectionsError && sectionsData) {
      sections = sectionsData as CourseSection[];
    }
  } catch (err: unknown) {
    console.warn("[CourseDetailsPage] Fetch sections error:", err);
  }

  // 5. Fetch Lessons (strictly publicly accessible metadata only)
  // Ensure lessons are associated with the requested course through their plan.
  let lessons: LessonPublicMeta[] = [];
  const planIds = plans.map((p) => p.id);

  if (planIds.length > 0) {
    try {
      const { data: lessonsData, error: lessonsError } = await supabase
        .from("lessons")
        .select(
          "id, plan_id, section_id, title, description, lesson_number, is_published"
        )
        .in("plan_id", planIds)
        .eq("is_published", true)
        .order("lesson_number", { ascending: true });

      if (!lessonsError && lessonsData) {
        lessons = lessonsData as LessonPublicMeta[];
      } else if (lessonsError) {
        console.warn(
          "[CourseDetailsPage] Fetch lessons notice:",
          lessonsError.message
        );
      }
    } catch (err: unknown) {
      console.warn("[CourseDetailsPage] Fetch lessons exception:", err);
    }
  }

  // 6. Fetch Student Reviews (only approved reviews)
  let reviews: CourseReview[] = [];
  try {
    const { data: reviewsData, error: reviewsError } = await supabase
      .from("course_reviews")
      .select(
        "id, course_id, rating, comment, is_approved, created_at, student_id"
      )
      .eq("course_id", course.id)
      .eq("is_approved", true)
      .order("created_at", { ascending: false });

    if (!reviewsError && reviewsData) {
      reviews = reviewsData as CourseReview[];
    }
  } catch (err: unknown) {
    console.warn("[CourseDetailsPage] Fetch reviews error:", err);
  }

  // Calculate actual lessons count from real data
  const lessonsCount =
    lessons.length > 0
      ? lessons.length
      : plans.reduce((max, p) => Math.max(max, p.lesson_count || 0), 0);

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0B101B] text-[#F0FDF4] font-sans selection:bg-[#2ECE95]/30 selection:text-white"
    >
      <Navbar />

      <main>
        {/* Course Hero Section */}
        <CourseHero course={course} lessonsCount={lessonsCount} />

        {/* Course Details Main Body */}
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 pb-20 sm:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Right Column: Main Content (Outcomes, Curriculum, Reviews, FAQ) */}
            <div className="lg:col-span-8 flex flex-col gap-8 lg:gap-10">
              {/* What You Will Learn */}
              <CourseOutcomes outcomes={outcomes} />

              {/* Course Curriculum */}
              <CourseCurriculum sections={sections} lessons={lessons} />

              {/* Student Reviews */}
              <CourseReviews reviews={reviews} />

              {/* FAQ Section */}
              <CourseFAQ />
            </div>

            {/* Left Column (RTL): Sticky Enrollment Card */}
            <aside className="lg:col-span-4 lg:sticky lg:top-28 z-20 w-full">
              <EnrollmentCard course={course} plans={plans} />
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
