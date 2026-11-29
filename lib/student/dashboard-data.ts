import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  AssessmentAttemptSummary,
  ContinueLearningTarget,
  Course,
  CourseSection,
  DashboardCourseAccessCard,
  DashboardUnitProgress,
  LessonProgressRecord,
  StudentProfileRecord,
} from "@/types";
import { getPlanBillingLabel } from "@/lib/courses/plan-utils";
import { buildUnitDashboardHref, parseLessonPath } from "@/lib/auth/redirects";
import { getStudentAccessContext } from "./access";
import { getStudentStreak } from "./streak";
import {
  getStudentLearningTimeSummary,
  type LearningTimeSummary,
} from "./learning-time";

interface RawLessonMeta {
  id: string;
  course_id: string;
  section_id: string | null;
  title: string;
  lesson_number: number;
  is_published: boolean;
}

export interface StudentDashboardData {
  profile: StudentProfileRecord;
  continueLearning: ContinueLearningTarget | null;
  intendedLessonInvalid: boolean;
  courseCards: DashboardCourseAccessCard[];
  accessibleUnitsCount: number;
  accessibleLessonsCount: number;
  completedLessonsCount: number;
  videoCompletedCount: number;
  recentAttempts: AssessmentAttemptSummary[];
  allAttempts: AssessmentAttemptSummary[];
  activeSubscriptionsCount: number;
  currentStreak: number;
  activeToday: boolean;
  learningTime: LearningTimeSummary;
}

function getNumericField(
  row: Record<string, unknown>,
  keys: string[]
): number | null {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "" && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return null;
}

function getStringField(
  row: Record<string, unknown>,
  keys: string[]
): string | null {
  for (const key of keys) {
    const val = row[key];
    if (typeof val === "string" && val.trim() !== "") return val.trim();
  }
  return null;
}

function buildUnitProgress(params: {
  course: Course;
  section: CourseSection;
  lessons: RawLessonMeta[];
  progressByLessonId: Map<string, LessonProgressRecord>;
  accessType: DashboardUnitProgress["accessType"];
  enrolledAt?: string | null;
}): DashboardUnitProgress {
  const { course, section, lessons, progressByLessonId, accessType, enrolledAt = null } = params;
  const sortedLessons = [...lessons].sort(
    (a, b) => a.lesson_number - b.lesson_number
  );

  let completedLessonsCount = 0;
  let videoCompletedCount = 0;
  let firstUncompleted: RawLessonMeta | null = null;

  for (const lesson of sortedLessons) {
    const prog = progressByLessonId.get(lesson.id);
    const isCompleted = Boolean(prog?.completed_at);
    const isVideoDone = Boolean(prog?.video_completed);
    if (isCompleted) {
      completedLessonsCount += 1;
    } else if (!firstUncompleted) {
      firstUncompleted = lesson;
    }
    if (isVideoDone) {
      videoCompletedCount += 1;
    }
  }

  const totalLessonsCount = sortedLessons.length;
  const progressPercent =
    totalLessonsCount > 0
      ? Math.round((completedLessonsCount / totalLessonsCount) * 100)
      : 0;

  const targetLesson = firstUncompleted ?? sortedLessons[0] ?? null;
  const nextLessonHref = buildUnitDashboardHref({
    courseId: course.id,
    sectionId: section.id,
    lessonId: targetLesson?.id ?? null,
  });

  return {
    sectionId: section.id,
    courseId: course.id,
    title: section.title,
    thumbnailUrl: section.thumbnail_url ?? null,
    enrolledAt,
    position: section.position,
    isFree: Boolean(section.is_free),
    accessType,
    totalLessonsCount,
    completedLessonsCount,
    videoCompletedCount,
    progressPercent,
    nextLessonHref,
    nextLessonTitle: targetLesson?.title ?? null,
  };
}

/**
 * Loads all real student dashboard data for the authenticated user without inventing
 * progress, grades, or subscription coverage.
 */
export async function getStudentDashboardData(
  supabase: SupabaseClient,
  user: User,
  intendedLessonPath?: string | null
): Promise<StudentDashboardData> {
  // Fetch core student data in parallel
  const [
    profileRes,
    coursesRes,
    sectionsRes,
    enrollmentsRes,
    lessonsRes,
    progressRes,
    accessContext,
    attemptsRes,
    streakData,
    learningTime,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, role, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("courses")
      .select("id, title, slug, description, subject, grade, track, price, thumbnail_url, is_published")
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    supabase
      .from("course_sections")
      .select("id, course_id, title, description, position, is_free, thumbnail_url, created_at")
      .order("position", { ascending: true }),
    supabase
      .from("student_unit_enrollments")
      .select("section_id, enrolled_at")
      .eq("student_id", user.id),
    supabase
      .from("lessons")
      .select("id, course_id, section_id, title, lesson_number, is_published")
      .eq("is_published", true)
      .order("lesson_number", { ascending: true }),
    supabase
      .from("lesson_progress")
      .select("id, student_id, lesson_id, video_completed, completed_at, updated_at")
      .eq("student_id", user.id),
    getStudentAccessContext(supabase, user.id),
    supabase
      .from("assessment_attempts")
      .select("*")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    getStudentStreak(supabase, user.id),
    getStudentLearningTimeSummary(supabase),
  ]);

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const profileRow = profileRes.data as Partial<StudentProfileRecord> | null;

  const profile: StudentProfileRecord = {
    id: user.id,
    full_name:
      profileRow?.full_name ||
      (typeof metadata.full_name === "string" ? metadata.full_name : null) ||
      (typeof metadata.name === "string" ? metadata.name : null) ||
      null,
    email: profileRow?.email || user.email || null,
    phone:
      profileRow?.phone ||
      (typeof metadata.phone === "string" ? metadata.phone : null) ||
      null,
    parent_phone:
      typeof metadata.parent_phone === "string" ? metadata.parent_phone : null,
    role: profileRow?.role || "student",
    created_at: profileRow?.created_at || user.created_at || null,
  };

  const courses = ((coursesRes.data || []) as Course[]).filter((c) => c.is_published !== false);
  const coursesById = new Map<string, Course>(courses.map((c) => [c.id, c]));

  const sections = (sectionsRes.data || []) as CourseSection[];
  const sectionsById = new Map<string, CourseSection>(sections.map((s) => [s.id, s]));

  const lessons = (lessonsRes.data || []) as RawLessonMeta[];
  const lessonsById = new Map<string, RawLessonMeta>(lessons.map((l) => [l.id, l]));
  const lessonsBySectionId = new Map<string, RawLessonMeta[]>();
  for (const lesson of lessons) {
    if (!lesson.section_id) continue;
    const list = lessonsBySectionId.get(lesson.section_id) || [];
    list.push(lesson);
    lessonsBySectionId.set(lesson.section_id, list);
  }

  const progressRecords = progressRes.error
    ? []
    : ((progressRes.data || []) as LessonProgressRecord[]);
  const progressByLessonId = new Map<string, LessonProgressRecord>();
  const enrollmentBySectionId = new Map<string, string>(
    enrollmentsRes.error
      ? []
      : ((enrollmentsRes.data || []) as Array<{ section_id: string; enrolled_at: string }>).map(
          (row) => [row.section_id, row.enrolled_at]
        )
  );
  const enrolledFreeSectionIds = new Set(enrollmentBySectionId.keys());

  for (const row of progressRecords) {
    progressByLessonId.set(row.lesson_id, row);
  }

  // Build My Courses cards:
  // 1. Active subscriptions grouped by plan (so full-term plan creates one card, never duplicate unit cards)
  const courseCards: DashboardCourseAccessCard[] = [];
  const coveredPaidSectionIds = new Set<string>();

  for (const subDetail of accessContext.activeSubscriptions) {
    const course = coursesById.get(subDetail.plan.course_id);
    if (!course) continue;

    // Only sections belonging to this course and explicitly linked via course_plan_sections
    const planSections = subDetail.sectionIds
      .map((id) => sectionsById.get(id))
      .filter((sec): sec is CourseSection => Boolean(sec && sec.course_id === course.id))
      .sort((a, b) => a.position - b.position);

    if (planSections.length === 0) continue;

    const unitCards: DashboardUnitProgress[] = planSections.map((sec) => {
      if (!sec.is_free) {
        coveredPaidSectionIds.add(sec.id);
      }
      return buildUnitProgress({
        course,
        section: sec,
        lessons: lessonsBySectionId.get(sec.id) || [],
        progressByLessonId,
        accessType: sec.is_free ? "free_unit" : subDetail.accessType,
        enrolledAt: sec.is_free ? enrollmentBySectionId.get(sec.id) ?? null : null,
      });
    });

    const totalLessonsCount = unitCards.reduce(
      (sum, u) => sum + u.totalLessonsCount,
      0
    );
    const completedLessonsCount = unitCards.reduce(
      (sum, u) => sum + u.completedLessonsCount,
      0
    );
    const progressPercent =
      totalLessonsCount > 0
        ? Math.round((completedLessonsCount / totalLessonsCount) * 100)
        : 0;

    const nextUnit =
      unitCards.find((u) => u.completedLessonsCount < u.totalLessonsCount && u.nextLessonHref) ||
      unitCards.find((u) => Boolean(u.nextLessonHref)) ||
      null;

    courseCards.push({
      key: `sub-${subDetail.subscription.id}`,
      courseId: course.id,
      courseTitle: course.title,
      courseSlug: course.slug,
      track: course.track,
      grade: course.grade,
      accessType: subDetail.accessType,
      planLabel: getPlanBillingLabel(subDetail.plan),
      expiresAt: subDetail.subscription.expires_at,
      units: unitCards,
      totalLessonsCount,
      completedLessonsCount,
      progressPercent,
      continueHref: nextUnit?.nextLessonHref ?? `/courses/${course.slug}`,
      continueLabel: nextUnit?.nextLessonTitle
        ? `متابعة: ${nextUnit.nextLessonTitle}`
        : "استعراض الكورس",
    });
  }

  // 2. Persistently enrolled free units, never inferred from lesson progress.
  const enrolledFreeSections = sections.filter(
    (sec) =>
      sec.is_free &&
      enrolledFreeSectionIds.has(sec.id) &&
      coursesById.has(sec.course_id)
  );

  for (const sec of enrolledFreeSections) {
    // If already displayed inside a full-term subscription card, avoid duplicating the unit card
    const alreadyCoveredInCard = courseCards.some(
      (card) =>
        card.courseId === sec.course_id &&
        card.units.some((u) => u.sectionId === sec.id)
    );
    if (alreadyCoveredInCard) continue;

    const course = coursesById.get(sec.course_id)!;
    const unitProgress = buildUnitProgress({
      course,
      section: sec,
      lessons: lessonsBySectionId.get(sec.id) || [],
      progressByLessonId,
      accessType: "free_unit",
      enrolledAt: enrollmentBySectionId.get(sec.id) ?? null,
    });

    courseCards.push({
      key: `free-${sec.id}`,
      courseId: course.id,
      courseTitle: course.title,
      courseSlug: course.slug,
      track: course.track,
      grade: course.grade,
      accessType: "free_unit",
      planLabel: "وحدة مجانية",
      expiresAt: null,
      units: [unitProgress],
      totalLessonsCount: unitProgress.totalLessonsCount,
      completedLessonsCount: unitProgress.completedLessonsCount,
      progressPercent: unitProgress.progressPercent,
      continueHref: unitProgress.nextLessonHref ?? `/courses/${course.slug}`,
      continueLabel: unitProgress.nextLessonTitle
        ? `متابعة: ${unitProgress.nextLessonTitle}`
        : "بدء الوحدة المجانية",
    });
  }

  // Compute unique accessible units & lessons summary (enrolled free + subscribed sections)
  const uniqueAccessibleUnitIds = new Set<string>();
  const uniqueAccessibleLessons = new Map<string, RawLessonMeta>();

  for (const card of courseCards) {
    for (const unit of card.units) {
      uniqueAccessibleUnitIds.add(unit.sectionId);
      for (const lesson of lessonsBySectionId.get(unit.sectionId) || []) {
        uniqueAccessibleLessons.set(lesson.id, lesson);
      }
    }
  }

  let completedLessonsCount = 0;
  let videoCompletedCount = 0;
  for (const row of progressRecords) {
    if (row.completed_at) completedLessonsCount += 1;
    if (row.video_completed) videoCompletedCount += 1;
  }

  // Resolve Continue Learning target:
  // Priority 1: Validated intended lesson from ?lesson=...
  let continueLearning: ContinueLearningTarget | null = null;
  let intendedLessonInvalid = false;

  if (intendedLessonPath) {
    const parsed = parseLessonPath(intendedLessonPath);
    if (!parsed) {
      intendedLessonInvalid = true;
    } else {
      const targetCourse = courses.find(
        (c) => c.track?.trim().toLowerCase() === parsed.track
      );
      const targetSection = targetCourse
        ? sections.find(
            (s) => s.course_id === targetCourse.id && s.position === parsed.unitNumber
          )
        : undefined;
      const targetLesson = targetSection
        ? lessons.find(
            (l) =>
              l.course_id === targetCourse!.id &&
              l.section_id === targetSection.id &&
              l.lesson_number === parsed.lessonNumber
          )
        : undefined;

      if (!targetCourse || !targetSection || !targetLesson) {
        intendedLessonInvalid = true;
      } else {
        const isFreeUnit = Boolean(targetSection.is_free);
        const hasAccess = isFreeUnit
          ? enrolledFreeSectionIds.has(targetSection.id) ||
            accessContext.accessibleSectionIds.has(targetSection.id)
          : accessContext.accessibleSectionIds.has(targetSection.id);
        const prog = progressByLessonId.get(targetLesson.id);
        const unitHref =
          buildUnitDashboardHref({
            courseId: targetCourse.id,
            sectionId: targetSection.id,
            lessonId: targetLesson.id,
          }) ?? parsed.path;

        continueLearning = {
          source: "intended",
          lessonId: targetLesson.id,
          lessonTitle: targetLesson.title,
          lessonNumber: targetLesson.lesson_number,
          unitNumber: targetSection.position,
          unitTitle: targetSection.title,
          courseTitle: targetCourse.title,
          courseSlug: targetCourse.slug,
          track: targetCourse.track,
          href: unitHref,
          hasAccess,
          isFreeUnit,
          isCompleted: Boolean(prog?.completed_at),
        };
      }
    }
  }

  // Priority 2: Most recently updated lesson from real lesson_progress
  if (!continueLearning && progressRecords.length > 0) {
    const sortedProgress = [...progressRecords].sort((a, b) => {
      const timeA = a.updated_at ? new Date(a.updated_at).getTime() : 0;
      const timeB = b.updated_at ? new Date(b.updated_at).getTime() : 0;
      return timeB - timeA;
    });

    for (const prog of sortedProgress) {
      const lesson = lessonsById.get(prog.lesson_id);
      if (!lesson || !lesson.section_id) continue;
      const course = coursesById.get(lesson.course_id);
      const section = sectionsById.get(lesson.section_id);
      if (!course || !section) continue;

      const isFreeUnit = Boolean(section.is_free);
      const hasAccess = isFreeUnit
        ? enrolledFreeSectionIds.has(section.id) ||
          accessContext.accessibleSectionIds.has(section.id)
        : accessContext.accessibleSectionIds.has(section.id);
      if (!hasAccess) continue;

      const href = buildUnitDashboardHref({
        courseId: course.id,
        sectionId: section.id,
        lessonId: lesson.id,
      });
      if (!href) continue;

      continueLearning = {
        source: "progress",
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        lessonNumber: lesson.lesson_number,
        unitNumber: section.position,
        unitTitle: section.title,
        courseTitle: course.title,
        courseSlug: course.slug,
        track: course.track,
        href,
        hasAccess: true,
        isFreeUnit,
        isCompleted: Boolean(prog.completed_at),
      };
      break;
    }
  }

  // Load real assessment attempts safely (never expose answer keys)
  let allAttempts: AssessmentAttemptSummary[] = [];
  if (!attemptsRes.error && attemptsRes.data && attemptsRes.data.length > 0) {
    const rawAttempts = attemptsRes.data as Record<string, unknown>[];
    const assessmentIds = Array.from(
      new Set(
        rawAttempts
          .map((row) => getStringField(row, ["assessment_id", "lesson_assessment_id"]))
          .filter((id): id is string => Boolean(id))
      )
    );

    const assessmentsMap = new Map<string, { title: string; lessonId: string | null }>();
    if (assessmentIds.length > 0) {
      try {
        const { data: assessData, error: assessErr } = await supabase
          .from("lesson_assessments")
          .select("id, title, lesson_id")
          .in("id", assessmentIds);

        if (!assessErr && assessData) {
          for (const a of assessData as Array<{
            id: string;
            title?: string | null;
            lesson_id?: string | null;
          }>) {
            assessmentsMap.set(a.id, {
              title: a.title || "اختبار تقييمي",
              lessonId: a.lesson_id ?? null,
            });
          }
        }
      } catch {
        // Ignore if lesson_assessments columns differ or access is restricted
      }
    }

    allAttempts = rawAttempts.map((row, idx) => {
      const assessmentId = getStringField(row, [
        "assessment_id",
        "lesson_assessment_id",
      ]);
      const assessmentMeta = assessmentId
        ? assessmentsMap.get(assessmentId)
        : undefined;
      const lessonId =
        getStringField(row, ["lesson_id"]) || assessmentMeta?.lessonId || null;
      const lesson = lessonId ? lessonsById.get(lessonId) : undefined;
      const section = lesson?.section_id
        ? sectionsById.get(lesson.section_id)
        : undefined;
      const course = lesson ? coursesById.get(lesson.course_id) : undefined;

      return {
        id: getStringField(row, ["id"]) || `attempt-${idx}`,
        assessmentTitle:
          getStringField(row, ["assessment_title", "title"]) ||
          assessmentMeta?.title ||
          (lesson ? `اختبار: ${lesson.title}` : "اختبار تقييمي"),
        lessonTitle: lesson?.title ?? null,
        unitTitle: section?.title ?? null,
        courseTitle: course?.title ?? null,
        track: course?.track ?? null,
        score: getNumericField(row, ["score", "earned_score", "correct_count"]),
        total: getNumericField(row, [
          "total_score",
          "max_score",
          "total_questions",
          "total",
        ]),
        submittedAt: getStringField(row, [
          "submitted_at",
          "completed_at",
          "created_at",
        ]),
        status: getStringField(row, ["status"]),
      };
    });
  }

  return {
    profile,
    continueLearning,
    intendedLessonInvalid,
    courseCards,
    accessibleUnitsCount: uniqueAccessibleUnitIds.size,
    accessibleLessonsCount: uniqueAccessibleLessons.size,
    completedLessonsCount,
    videoCompletedCount,
    recentAttempts: allAttempts.slice(0, 5),
    allAttempts,
    activeSubscriptionsCount: accessContext.activeSubscriptions.length,
    currentStreak: streakData.currentStreak,
    activeToday: streakData.activeToday,
    learningTime,
  };
}
