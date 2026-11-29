import { notFound } from "next/navigation";
import type { Course, CourseSection, LessonPublicMeta } from "@/types";
import { requireStudent } from "@/lib/auth/require-student";
import { buildUnitDashboardHref } from "@/lib/auth/redirects";
import { isValidUuid } from "@/lib/lessons/validation";
import { checkStudentSectionAccess } from "@/lib/student/access";
import { getStudentLessonContent } from "@/lib/student/lesson-content";
import { UnitDashboardView } from "@/components/dashboard/UnitDashboardView";

export const dynamic = "force-dynamic";

interface UnitPageProps {
  params: Promise<{ courseId: string; sectionId: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

export default async function UnitLearningPage({ params, searchParams }: UnitPageProps) {
  const { courseId, sectionId } = await params;
  const requestedLessonId = (await searchParams).lesson?.trim() || null;
  if (!isValidUuid(courseId) || !isValidUuid(sectionId)) notFound();

  const returnPath = buildUnitDashboardHref({
    courseId,
    sectionId,
    lessonId: requestedLessonId && isValidUuid(requestedLessonId) ? requestedLessonId : null,
  }) || "/dashboard";
  const { user, supabase } = await requireStudent(returnPath);

  const [courseRes, sectionRes, lessonsRes, accessCheck] = await Promise.all([
    supabase.from("courses")
      .select("id, title, slug, description, subject, grade, track, price, thumbnail_url, is_published")
      .eq("id", courseId).eq("is_published", true).maybeSingle(),
    supabase.from("course_sections")
      .select("id, course_id, title, description, position, is_free, thumbnail_url, created_at")
      .eq("id", sectionId).eq("course_id", courseId).maybeSingle(),
    supabase.from("lessons")
      .select("id, course_id, section_id, title, description, lesson_number, is_published")
      .eq("course_id", courseId).eq("section_id", sectionId)
      .eq("is_published", true).order("lesson_number", { ascending: true }),
    checkStudentSectionAccess(supabase, user.id, sectionId, courseId),
  ]);

  if (courseRes.error || !courseRes.data || sectionRes.error || !sectionRes.data) notFound();
  const course = courseRes.data as Course;
  const section: CourseSection = {
    id: sectionRes.data.id,
    course_id: sectionRes.data.course_id,
    title: sectionRes.data.title,
    description: sectionRes.data.description ?? null,
    position: sectionRes.data.position,
    is_free: Boolean(sectionRes.data.is_free),
    thumbnail_url: sectionRes.data.thumbnail_url ?? null,
    created_at: sectionRes.data.created_at,
  };
  if (section.is_free && !accessCheck.hasAccess) notFound();

  const lessons: LessonPublicMeta[] = (lessonsRes.data || []).map((row) => ({
    id: row.id,
    course_id: row.course_id,
    section_id: row.section_id ?? null,
    title: row.title,
    description: row.description ?? null,
    lesson_number: row.lesson_number,
    is_published: Boolean(row.is_published),
  }));
  let selectedLesson = requestedLessonId
    ? lessons.find((lesson) => lesson.id === requestedLessonId) ||
      (/^[1-9]\d*$/.test(requestedLessonId)
        ? lessons.find((lesson) => lesson.lesson_number === Number(requestedLessonId))
        : undefined) || null
    : lessons[0] ?? null;
  const lessonNotFound = Boolean(requestedLessonId && !selectedLesson && lessons.length);
  if (lessonNotFound) selectedLesson = lessons[0] ?? null;

  let explanationVideoUrl: string | null = null;
  let solutionVideoUrl: string | null = null;
  let isLessonCompleted = false;
  if (accessCheck.hasAccess && selectedLesson) {
    const [lessonContent, { data: progressData }] = await Promise.all([
      getStudentLessonContent(supabase, selectedLesson.id, {
        allowLegacyFallback: accessCheck.hasAccess,
      }),
      supabase
        .from("lesson_progress")
        .select("completed_at")
        .eq("student_id", user.id)
        .eq("lesson_id", selectedLesson.id)
        .maybeSingle(),
    ]);
    explanationVideoUrl = lessonContent.explanationVideo.isAvailable
      ? lessonContent.explanationVideo.videoUrl
      : null;
    solutionVideoUrl = lessonContent.solutionVideo.isAvailable
      ? lessonContent.solutionVideo.videoUrl
      : null;
    isLessonCompleted = Boolean(progressData?.completed_at);
  }

  return <UnitDashboardView
    course={course}
    section={section}
    lessons={lessons}
    selectedLesson={selectedLesson}
    explanationVideoUrl={explanationVideoUrl}
    solutionVideoUrl={solutionVideoUrl}
    hasAccess={accessCheck.hasAccess}
    isFreeUnit={accessCheck.isFree}
    lessonNotFound={lessonNotFound}
    isLessonCompleted={isLessonCompleted}
  />;
}
