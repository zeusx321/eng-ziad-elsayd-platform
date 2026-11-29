import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidUuid } from "@/lib/lessons/validation";

export type FreeUnitEnrollmentResult =
  | { ok: true; enrollmentId: string; enrolledAt: string }
  | {
      ok: false;
      reason: "unauthenticated" | "invalid_unit" | "not_enrollable" | "database_error";
    };

/**
 * Enrolls the currently authenticated student in a published course's free unit.
 * The database unique constraint on (student_id, section_id) makes retries safe.
 */
export async function enrollCurrentStudentInFreeUnit(
  supabase: SupabaseClient,
  courseId: string,
  sectionId: string
): Promise<FreeUnitEnrollmentResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return { ok: false, reason: "unauthenticated" };
  if (!isValidUuid(courseId) || !isValidUuid(sectionId)) {
    return { ok: false, reason: "invalid_unit" };
  }

  const [courseResult, sectionResult] = await Promise.all([
    supabase
      .from("courses")
      .select("id")
      .eq("id", courseId)
      .eq("is_published", true)
      .maybeSingle(),
    supabase
      .from("course_sections")
      .select("id, course_id")
      .eq("id", sectionId)
      .eq("course_id", courseId)
      .eq("is_free", true)
      .maybeSingle(),
  ]);

  if (courseResult.error || sectionResult.error) {
    return { ok: false, reason: "database_error" };
  }
  if (!courseResult.data || !sectionResult.data) {
    return { ok: false, reason: "not_enrollable" };
  }

  const { error: insertError } = await supabase
    .from("student_unit_enrollments")
    .upsert(
      {
        student_id: user.id,
        course_id: courseId,
        section_id: sectionId,
      },
      { onConflict: "student_id,section_id", ignoreDuplicates: true }
    );

  if (insertError) return { ok: false, reason: "database_error" };

  const { data: enrollment, error: selectError } = await supabase
    .from("student_unit_enrollments")
    .select("id, enrolled_at")
    .eq("student_id", user.id)
    .eq("section_id", sectionId)
    .maybeSingle();

  if (selectError || !enrollment) {
    return { ok: false, reason: "database_error" };
  }

  return {
    ok: true,
    enrollmentId: enrollment.id,
    enrolledAt: enrollment.enrolled_at,
  };
}
