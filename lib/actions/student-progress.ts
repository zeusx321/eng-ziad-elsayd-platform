"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { completeAuthenticatedStudentLesson } from "@/lib/student/lesson-completion";

export type CompleteLessonActionResult =
  | { ok: true; completedAt: string }
  | { ok: false; error: string };

/**
 * Authenticated server action to mark a lesson completed and record today's
 * Africa/Cairo study day in `student_activity_days`.
 */
export async function completeLessonAction(
  lessonId: string
): Promise<CompleteLessonActionResult> {
  const supabase = await createClient();
  const result = await completeAuthenticatedStudentLesson(supabase, lessonId);

  if (!result.ok) {
    if (result.reason === "unauthenticated") {
      return { ok: false, error: "يجب تسجيل الدخول أولاً." };
    }
    if (result.reason === "forbidden") {
      return { ok: false, error: "ليس لديك صلاحية للوصول إلى هذا الدرس." };
    }
    if (result.reason === "not_found" || result.reason === "invalid_lesson") {
      return { ok: false, error: "الدرس غير متاح." };
    }
    return {
      ok: false,
      error: "تعذر تسجيل إكمال الدرس حالياً. حاول مرة أخرى.",
    };
  }

  revalidatePath("/dashboard");
  return { ok: true, completedAt: result.completedAt };
}
