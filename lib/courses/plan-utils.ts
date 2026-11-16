import { CoursePlan } from "@/types";

/**
 * Returns a student-facing Arabic label for the subscription plan.
 * Never exposes raw values like "unit", "term", or "monthly".
 */
export function getPlanBillingLabel(plan: CoursePlan): string {
  const period = plan.billing_period?.trim().toLowerCase();
  const unitNum = plan.unit_number != null ? Number(plan.unit_number) : null;

  if (period === "unit") {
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
    if (termNum === 2) {
      return "الترم الثاني كامل";
    }
    return "الترم الأول كامل";
  }

  if (period === "monthly") {
    return plan.month_number
      ? `اشتراك الشهر ${plan.month_number}`
      : "اشتراك شهري";
  }

  return "اشتراك الخطة";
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

