import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CoursePlan,
  CoursePlanSectionRecord,
  StudentAccessType,
  StudentSubscriptionRecord,
} from "@/types";

export interface ActiveSubscriptionDetail {
  subscription: StudentSubscriptionRecord;
  plan: CoursePlan;
  sectionIds: string[];
  accessType: Exclude<StudentAccessType, "free_unit">;
}

export interface StudentAccessContext {
  activeSubscriptions: ActiveSubscriptionDetail[];
  accessibleSectionIds: Set<string>;
  sectionAccessMap: Map<string, ActiveSubscriptionDetail>;
}

/**
 * Determines whether a subscription row is currently active.
 * Rejects expired, pending, cancelled, or future-dated subscriptions.
 */
export function isSubscriptionCurrentlyActive(
  sub: Pick<StudentSubscriptionRecord, "status" | "starts_at" | "expires_at">,
  now: Date = new Date()
): boolean {
  const status = sub.status?.trim().toLowerCase();
  if (status !== "active") {
    return false;
  }

  if (sub.starts_at) {
    const startsAt = new Date(sub.starts_at);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() > now.getTime()) {
      return false;
    }
  }

  if (sub.expires_at) {
    const expiresAt = new Date(sub.expires_at);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
      return false;
    }
  }

  return true;
}

function classifyPlanAccessType(
  plan: Pick<CoursePlan, "billing_period">
): Exclude<StudentAccessType, "free_unit"> {
  const period = plan.billing_period?.trim().toLowerCase();
  if (period === "term") return "full_term";
  if (period === "unit") return "unit_subscription";
  return "legacy_plan";
}

/**
 * Loads the authenticated student's active subscriptions and the exact sections
 * covered via `course_plan_sections` (never guessed from plan names).
 */
export async function getStudentAccessContext(
  supabase: SupabaseClient,
  studentId: string
): Promise<StudentAccessContext> {
  const emptyContext: StudentAccessContext = {
    activeSubscriptions: [],
    accessibleSectionIds: new Set<string>(),
    sectionAccessMap: new Map<string, ActiveSubscriptionDetail>(),
  };

  if (!studentId) return emptyContext;

  const { data: subsData, error: subsError } = await supabase
    .from("student_subscriptions")
    .select("id, student_id, plan_id, status, starts_at, expires_at, created_at")
    .eq("student_id", studentId);

  if (subsError) {
    console.warn("[getStudentAccessContext] student_subscriptions error:", subsError.message);
    return emptyContext;
  }

  const now = new Date();
  const activeSubs = ((subsData || []) as StudentSubscriptionRecord[]).filter((sub) =>
    isSubscriptionCurrentlyActive(sub, now)
  );

  if (activeSubs.length === 0) {
    return emptyContext;
  }

  const planIds = Array.from(
    new Set(activeSubs.map((s) => s.plan_id).filter(Boolean))
  );

  if (planIds.length === 0) {
    return emptyContext;
  }

  const [plansRes, planSectionsRes] = await Promise.all([
    supabase
      .from("course_plans")
      .select(
        "id, course_id, term, billing_period, unit_number, price, lesson_count, is_available, month_number, academic_year, created_at"
      )
      .in("id", planIds),
    supabase
      .from("course_plan_sections")
      .select("plan_id, section_id")
      .in("plan_id", planIds),
  ]);

  if (plansRes.error) {
    console.warn("[getStudentAccessContext] course_plans error:", plansRes.error.message);
    return emptyContext;
  }

  if (planSectionsRes.error) {
    console.warn(
      "[getStudentAccessContext] course_plan_sections error:",
      planSectionsRes.error.message
    );
    return emptyContext;
  }

  const plansMap = new Map<string, CoursePlan>();
  for (const plan of (plansRes.data || []) as CoursePlan[]) {
    plansMap.set(plan.id, plan);
  }

  const sectionsByPlan = new Map<string, string[]>();
  for (const row of (planSectionsRes.data || []) as CoursePlanSectionRecord[]) {
    if (!row.plan_id || !row.section_id) continue;
    const list = sectionsByPlan.get(row.plan_id) || [];
    if (!list.includes(row.section_id)) {
      list.push(row.section_id);
    }
    sectionsByPlan.set(row.plan_id, list);
  }

  const activeSubscriptions: ActiveSubscriptionDetail[] = [];
  const accessibleSectionIds = new Set<string>();
  const sectionAccessMap = new Map<string, ActiveSubscriptionDetail>();

  for (const sub of activeSubs) {
    const plan = plansMap.get(sub.plan_id);
    if (!plan) continue;

    const sectionIds = sectionsByPlan.get(plan.id) || [];
    const detail: ActiveSubscriptionDetail = {
      subscription: sub,
      plan,
      sectionIds,
      accessType: classifyPlanAccessType(plan),
    };

    activeSubscriptions.push(detail);

    for (const secId of sectionIds) {
      accessibleSectionIds.add(secId);
      const existing = sectionAccessMap.get(secId);
      // Prefer full_term label when multiple active plans cover the same section
      if (!existing || detail.accessType === "full_term") {
        sectionAccessMap.set(secId, detail);
      }
    }
  }

  return {
    activeSubscriptions,
    accessibleSectionIds,
    sectionAccessMap,
  };
}

export interface SectionAccessCheckResult {
  hasAccess: boolean;
  isFree: boolean;
  accessType: StudentAccessType | null;
}

/**
 * Server-side authorization check for a specific course section.
 * - Free sections (`is_free = true`) are accessible to authenticated students without payment.
 * - Paid sections require an active subscription linked to `sectionId` via `course_plan_sections`.
 */
export async function checkStudentSectionAccess(
  supabase: SupabaseClient,
  studentId: string | null | undefined,
  sectionId: string,
  expectedCourseId?: string
): Promise<SectionAccessCheckResult> {
  if (!sectionId) {
    return { hasAccess: false, isFree: false, accessType: null };
  }

  const { data: section, error } = await supabase
    .from("course_sections")
    .select("id, course_id, is_free")
    .eq("id", sectionId)
    .maybeSingle();

  if (error || !section) {
    return { hasAccess: false, isFree: false, accessType: null };
  }

  if (expectedCourseId && section.course_id !== expectedCourseId) {
    return { hasAccess: false, isFree: false, accessType: null };
  }

  const isFree = Boolean(section.is_free);
  if (isFree) {
    if (!studentId) {
      return { hasAccess: false, isFree: true, accessType: null };
    }

    const { data: enrollment, error: enrollmentError } = await supabase
      .from("student_unit_enrollments")
      .select("id")
      .eq("student_id", studentId)
      .eq("course_id", section.course_id)
      .eq("section_id", section.id)
      .maybeSingle();

    if (enrollmentError || !enrollment) {
      return { hasAccess: false, isFree: true, accessType: null };
    }

    return {
      hasAccess: true,
      isFree: true,
      accessType: "free_unit",
    };
  }

  if (!studentId) {
    return { hasAccess: false, isFree: false, accessType: null };
  }

  const accessContext = await getStudentAccessContext(supabase, studentId);
  const matchingSubscription = accessContext.sectionAccessMap.get(section.id);

  if (
    !matchingSubscription ||
    matchingSubscription.plan.course_id !== section.course_id
  ) {
    return { hasAccess: false, isFree: false, accessType: null };
  }

  return {
    hasAccess: true,
    isFree: false,
    accessType: matchingSubscription.accessType,
  };
}
