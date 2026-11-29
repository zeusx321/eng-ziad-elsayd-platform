import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidUuid } from "@/lib/lessons/validation";
import { checkStudentSectionAccess } from "./access";
import { recordStudentActivityDay } from "./streak";

export type CompleteLessonResult =
  | { ok: true; completedAt: string; activityDate: string | null }
  | {
      ok: false;
      reason:
        | "unauthenticated"
        | "invalid_lesson"
        | "not_found"
        | "forbidden"
        | "database_error";
    };

/**
 * Marks a lesson as genuinely completed for the currently authenticated student
 * and records today's Africa/Cairo study day in `student_activity_days`.
 *
 * Security:
 * - Derives `student_id` exclusively from `supabase.auth.getUser()`.
 * - Verifies the lesson is published and the student has active access to its unit.
 * - Never trusts client-supplied student IDs or dates.
 */
export async function completeAuthenticatedStudentLesson(
  supabase: SupabaseClient,
  lessonId: string,
  now: Date = new Date()
): Promise<CompleteLessonResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, reason: "unauthenticated" };
  }

  if (!isValidUuid(lessonId)) {
    return { ok: false, reason: "invalid_lesson" };
  }

  const { data: lesson, error: lessonError } = await supabase
    .from("lessons")
    .select("id, course_id, section_id, is_published")
    .eq("id", lessonId)
    .eq("is_published", true)
    .maybeSingle();

  if (lessonError) {
    return { ok: false, reason: "database_error" };
  }
  if (!lesson || !lesson.section_id) {
    return { ok: false, reason: "not_found" };
  }

  const access = await checkStudentSectionAccess(
    supabase,
    user.id,
    lesson.section_id,
    lesson.course_id
  );
  if (!access.hasAccess) {
    return { ok: false, reason: "forbidden" };
  }

  const nowIso = now.toISOString();
  const { error: progressError } = await supabase
    .from("lesson_progress")
    .upsert(
      {
        student_id: user.id,
        lesson_id: lesson.id,
        completed_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "student_id,lesson_id" }
    );

  if (progressError) {
    return { ok: false, reason: "database_error" };
  }

  const activityResult = await recordStudentActivityDay(supabase, user.id, now);

  return {
    ok: true,
    completedAt: nowIso,
    activityDate: activityResult.ok ? activityResult.activityDate : null,
  };
}
