import type {
  CoursePlan,
  CoursePlanSectionRecord,
  CourseSection,
  LessonPublicMeta,
} from "@/types";

export interface CoursePlanPresentation {
  plan: CoursePlan;
  label: string;
  isFullTerm: boolean;
  isFreeUnit: boolean;
  coveredSections: CourseSection[];
  freeSection: CourseSection | null;
  actualLessonCount: number;
}

/**
 * Returns a student-facing label for the subscription plan.
 * Never exposes raw values like "unit", "term", or "monthly".
 */
export function getPlanBillingLabel(
  plan: CoursePlan,
  isEnglish: boolean = false
): string {
  const period = plan.billing_period?.trim().toLowerCase();
  const unitNum = plan.unit_number != null ? Number(plan.unit_number) : null;

  if (period === "unit") {
    if (isEnglish) {
      return unitNum ? `Unit ${unitNum}` : "Unit Plan";
    }
    switch (unitNum) {
      case 1:
        return "الوحدة الأولى";
      case 2:
        return "الوحدة الثانية";
      case 3:
        return "الوحدة الثالثة";
      case 4:
        return "الوحدة الرابعة";
      default:
        return unitNum ? `الوحدة ${unitNum}` : "اشتراك الوحدة";
    }
  }

  if (period === "term") {
    const termNum = Number(plan.term);
    if (isEnglish) {
      return termNum === 2 ? "Full Term 2" : "Full Term";
    }
    if (termNum === 2) {
      return "الترم الثاني كامل";
    }
    return "الترم الأول كامل";
  }

  if (period === "monthly") {
    if (isEnglish) {
      return plan.month_number ? `Month ${plan.month_number}` : "Monthly Plan";
    }
    return plan.month_number
      ? `اشتراك الشهر ${plan.month_number}`
      : "اشتراك شهري";
  }

  return isEnglish ? "Subscription Plan" : "اشتراك الخطة";
}

/**
 * Check if the plan is a full term plan
 */
export function isFullTermPlan(plan: CoursePlan): boolean {
  return plan.billing_period?.trim().toLowerCase() === "term";
}

/**
 * Sorts plans strictly in the required order:
 * 1. Unit 1
 * 2. Unit 2
 * 3. Unit 3
 * 4. Unit 4
 * 5. Full term
 */
export function getPlanSortOrder(plan: CoursePlan): number {
  const period = plan.billing_period?.trim().toLowerCase();
  const unitNum = plan.unit_number != null ? Number(plan.unit_number) : null;

  if (period === "unit") {
    if (unitNum === 1) return 1;
    if (unitNum === 2) return 2;
    if (unitNum === 3) return 3;
    if (unitNum === 4) return 4;
    return unitNum ? 4 + unitNum : 5;
  }

  if (period === "term") {
    return 10; // Full term always comes after units
  }

  if (period === "monthly") {
    return 20 + (Number(plan.month_number) || 0);
  }

  return 30;
}

export function sortCoursePlans(plans: CoursePlan[]): CoursePlan[] {
  return [...plans].sort((a, b) => getPlanSortOrder(a) - getPlanSortOrder(b));
}

/**
 * Filters visible plans to current unit & term offerings (keeping legacy monthly plans hidden)
 * and sorts them in Unit 1 -> Unit 2 -> Unit 3 -> Unit 4 -> Full Term order.
 * Never filters out paid plans merely because `is_available = false`.
 */
export function getDisplayableCoursePlans(plans: CoursePlan[]): CoursePlan[] {
  const valid = (plans || []).filter((p) => {
    const period = p.billing_period?.trim().toLowerCase();
    return period === "unit" || period === "term";
  });
  return sortCoursePlans(valid);
}

/**
 * Builds typed enrollment plan presentations using `course_plan_sections` and
 * `course_sections.is_free` as the source of truth:
 * - A plan is free ONLY when it covers exactly one section and that section has `is_free = true`.
 * - A Full Term plan covering a free section + paid sections remains a paid plan.
 * - `course_plans.is_available = false` never disables free section access.
 */
export function buildCoursePlanPresentations(params: {
  courseId: string;
  plans: CoursePlan[];
  sections: CourseSection[];
  planSections: CoursePlanSectionRecord[];
  lessons: LessonPublicMeta[];
  planSectionsReadable?: boolean;
  isEnglish?: boolean;
}): CoursePlanPresentation[] {
  const {
    courseId,
    plans,
    sections,
    planSections,
    lessons,
    planSectionsReadable = true,
    isEnglish = false,
  } = params;

  const sortedPlans = getDisplayableCoursePlans(plans);
  const sectionsById = new Map<string, CourseSection>();
  for (const sec of sections) {
    if (sec.course_id === courseId) {
      sectionsById.set(sec.id, sec);
    }
  }

  const lessonCountBySectionId = new Map<string, number>();
  for (const lesson of lessons) {
    if (lesson.course_id !== courseId || !lesson.is_published || !lesson.section_id) {
      continue;
    }
    lessonCountBySectionId.set(
      lesson.section_id,
      (lessonCountBySectionId.get(lesson.section_id) || 0) + 1
    );
  }

  const sectionIdsByPlanId = new Map<string, string[]>();
  for (const row of planSections) {
    if (!row.plan_id || !row.section_id) continue;
    if (!sectionsById.has(row.section_id)) continue;
    const list = sectionIdsByPlanId.get(row.plan_id) || [];
    if (!list.includes(row.section_id)) {
      list.push(row.section_id);
    }
    sectionIdsByPlanId.set(row.plan_id, list);
  }

  return sortedPlans.map((plan) => {
    const fullTerm = isFullTermPlan(plan);
    const linkedIds = sectionIdsByPlanId.get(plan.id) || [];
    let coveredSections = linkedIds
      .map((id) => sectionsById.get(id))
      .filter((sec): sec is CourseSection => Boolean(sec))
      .sort((a, b) => a.position - b.position);

    // Fallback only when `course_plan_sections` could not be queried (e.g. DB RLS/GRANT)
    // and the plan is explicitly a single-unit plan for a matching unit position.
    if (
      coveredSections.length === 0 &&
      !planSectionsReadable &&
      !fullTerm &&
      plan.billing_period?.trim().toLowerCase() === "unit" &&
      plan.unit_number != null
    ) {
      const matched = sections.find(
        (sec) =>
          sec.course_id === courseId &&
          sec.position === Number(plan.unit_number)
      );
      if (matched) {
        coveredSections = [matched];
      }
    }

    const isFreeUnit =
      !fullTerm &&
      coveredSections.length === 1 &&
      Boolean(coveredSections[0].is_free);

    const freeSection = isFreeUnit ? coveredSections[0] : null;

    const realLessonsFromSections = coveredSections.reduce(
      (sum, sec) => sum + (lessonCountBySectionId.get(sec.id) || 0),
      0
    );

    const actualLessonCount =
      realLessonsFromSections > 0
        ? realLessonsFromSections
        : typeof plan.lesson_count === "number" && plan.lesson_count > 0
        ? plan.lesson_count
        : 0;

    return {
      plan,
      label: getPlanBillingLabel(plan, isEnglish),
      isFullTerm: fullTerm,
      isFreeUnit,
      coveredSections,
      freeSection,
      actualLessonCount,
    };
  });
}

