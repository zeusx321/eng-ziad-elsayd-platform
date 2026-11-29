import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  Course,
  CoursePlan,
  CoursePlanSectionRecord,
  CourseOutcome,
  CourseSection,
  LessonPublicMeta,
  CourseReview,
} from "@/types";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";
import CourseHero from "@/components/course-details/CourseHero";
import EnrollmentCard from "@/components/course-details/EnrollmentCard";
import { getDisplayableCoursePlans } from "@/lib/courses/plan-utils";
import CourseOutcomes from "@/components/course-details/CourseOutcomes";
import CourseCurriculum from "@/components/course-details/CourseCurriculum";
import CourseReviews from "@/components/course-details/CourseReviews";
import CourseFAQ from "@/components/course-details/CourseFAQ";
import { getStudentAccessContext } from "@/lib/student/access";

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
    const { data: course, error } = await supabase
      .from("courses")
      .select("title, description, is_published")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (!error && !course) {
      notFound();
    }

    if (!course) {
      throw new Error(error?.message || "Failed to load course metadata");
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

  if (courseError) {
    console.error(
      `[CourseDetailsPage] Fetch course error for slug "${slug}":`,
      courseError.message
    );
    throw new Error(`تعذر تحميل بيانات الكورس: ${courseError.message}`);
  }

  if (!courseData) {
    console.warn(`[CourseDetailsPage] Course not found for slug: ${slug}`);
    notFound();
  }

  const course: Course = courseData as Course;

  // 2. Fetch Auth User, Plans, Outcomes, Sections, Lessons, and Reviews in parallel
  const [userRes, plansRes, outcomesRes, sectionsRes, lessonsRes, reviewsRes] =
    await Promise.all([
      supabase.auth.getUser(),
      supabase
        .from("course_plans")
        .select(
          "id, course_id, term, billing_period, unit_number, price, lesson_count, is_available, month_number, academic_year, created_at"
        )
        .eq("course_id", course.id),
      supabase
        .from("course_outcomes")
        .select("id, course_id, title, position, created_at")
        .eq("course_id", course.id)
        .order("position", { ascending: true }),
      supabase
        .from("course_sections")
        .select("id, course_id, title, description, position, is_free, created_at")
        .eq("course_id", course.id)
        .order("position", { ascending: true }),
      supabase
        .from("lessons")
        .select(
          "id, course_id, section_id, title, description, lesson_number, is_published"
        )
        .eq("course_id", course.id)
        .eq("is_published", true)
        .order("lesson_number", { ascending: true }),
      supabase
        .from("course_reviews")
        .select(
          "id, course_id, rating, comment, is_approved, created_at, student_id"
        )
        .eq("course_id", course.id)
        .eq("is_approved", true)
        .order("created_at", { ascending: false }),
    ]);

  const user = userRes.data?.user ?? null;
  const isAuthenticated = Boolean(user);

  let plans: CoursePlan[] = [];
  let plansError: string | null = null;
  if (plansRes.error) {
    console.error("[CourseDetailsPage] Fetch plans error:", plansRes.error.message);
    plansError = "تعذر تحميل خطط الاشتراك حالياً. يرجى تحديث الصفحة والمحاولة مرة أخرى.";
  } else if (plansRes.data) {
    // Display only 'unit' and 'term' billing types (hide legacy 'monthly' plans)
    // and never filter out paid plans merely because `is_available = false`.
    plans = getDisplayableCoursePlans(plansRes.data as CoursePlan[]);
  }

  const planIds = plans.map((p) => p.id).filter(Boolean);
  const [accessContext, planSectionsRes] = await Promise.all([
    user ? getStudentAccessContext(supabase, user.id) : Promise.resolve(null),
    planIds.length > 0
      ? supabase
          .from("course_plan_sections")
          .select("plan_id, section_id")
          .in("plan_id", planIds)
      : Promise.resolve({ data: [] as CoursePlanSectionRecord[], error: null }),
  ]);

  const accessibleSectionIds = accessContext
    ? Array.from(accessContext.accessibleSectionIds)
    : [];

  let planSections: CoursePlanSectionRecord[] = [];
  let planSectionsReadable = true;
  if (planSectionsRes.error) {
    planSectionsReadable = false;
    console.warn(
      "[CourseDetailsPage] Fetch course_plan_sections error:",
      planSectionsRes.error.message
    );
  } else if (planSectionsRes.data) {
    planSections = planSectionsRes.data as CoursePlanSectionRecord[];
  }

  let outcomes: CourseOutcome[] = [];
  if (outcomesRes.error) {
    console.warn("[CourseDetailsPage] Fetch outcomes error:", outcomesRes.error.message);
  } else if (outcomesRes.data) {
    outcomes = outcomesRes.data as CourseOutcome[];
  }

  let sections: CourseSection[] = [];
  let lessons: LessonPublicMeta[] = [];
  let curriculumError: string | null = null;

  if (sectionsRes.error) {
    console.error(
      "[CourseDetailsPage] Fetch sections error:",
      sectionsRes.error.message
    );
    curriculumError =
      "تعذر تحميل وحدات ومحتوى الكورس حالياً. يرجى تحديث الصفحة والمحاولة مرة أخرى.";
  } else if (sectionsRes.data) {
    sections = sectionsRes.data.map((sec) => ({
      id: sec.id,
      course_id: sec.course_id,
      title: sec.title,
      description: sec.description ?? null,
      position: sec.position,
      is_free: Boolean(sec.is_free),
      created_at: sec.created_at,
    }));
  }

  if (lessonsRes.error) {
    console.error(
      "[CourseDetailsPage] Fetch lessons error:",
      lessonsRes.error.message
    );
    curriculumError =
      "تعذر تحميل دروس الكورس حالياً. يرجى تحديث الصفحة والمحاولة مرة أخرى.";
  } else if (lessonsRes.data) {
    lessons = lessonsRes.data.map((lesson) => ({
      id: lesson.id,
      course_id: lesson.course_id,
      section_id: lesson.section_id ?? null,
      title: lesson.title,
      description: lesson.description ?? null,
      lesson_number: lesson.lesson_number,
      is_published: Boolean(lesson.is_published),
    }));
  }

  let reviews: CourseReview[] = [];
  if (reviewsRes.error) {
    console.warn("[CourseDetailsPage] Fetch reviews error:", reviewsRes.error.message);
  } else if (reviewsRes.data) {
    reviews = reviewsRes.data as CourseReview[];
  }

  const hasFreeUnit = sections.some((sec) => sec.is_free);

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
            {/* Right Column (Desktop RTL) / Below EnrollmentCard (Mobile): Main Content */}
            <div className="order-2 lg:order-1 lg:col-span-8 flex flex-col gap-8 lg:gap-10">
              {/* What You Will Learn */}
              <CourseOutcomes outcomes={outcomes} />

              {/* Course Curriculum */}
              <CourseCurriculum
                courseId={course.id}
                track={course.track}
                sections={sections}
                lessons={lessons}
                isAuthenticated={isAuthenticated}
                accessibleSectionIds={accessibleSectionIds}
                error={curriculumError}
              />

              {/* Student Reviews */}
              <CourseReviews reviews={reviews} />

              {/* FAQ Section */}
              <CourseFAQ />
            </div>

            {/* Left Column (Desktop RTL) / Directly Below Hero (Mobile): Sticky Enrollment Card */}
            <aside className="order-1 lg:order-2 lg:col-span-4 lg:sticky lg:top-28 z-20 w-full">
              <EnrollmentCard
                course={course}
                plans={plans}
                sections={sections}
                planSections={planSections}
                planSectionsReadable={planSectionsReadable}
                lessons={lessons}
                isAuthenticated={isAuthenticated}
                hasFreeUnit={hasFreeUnit}
                plansError={plansError}
              />
            </aside>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
