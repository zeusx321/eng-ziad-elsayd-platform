"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  buildAuthHref,
  buildFreeEnrollmentIntentHref,
  buildUnitDashboardHref,
} from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";
import { enrollCurrentStudentInFreeUnit } from "@/lib/student/enroll-free-unit";

export async function startFreeUnitAction(formData: FormData): Promise<void> {
  const courseId = String(formData.get("courseId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");
  const lessonId = String(formData.get("lessonId") ?? "") || null;

  const destination = buildUnitDashboardHref({ courseId, sectionId, lessonId });
  const intentHref = buildFreeEnrollmentIntentHref({
    courseId,
    sectionId,
    lessonId,
  });
  if (!destination || !intentHref) redirect("/dashboard");

  const supabase = await createClient();
  const result = await enrollCurrentStudentInFreeUnit(
    supabase,
    courseId,
    sectionId
  );

  if (!result.ok && result.reason === "unauthenticated") {
    redirect(buildAuthHref("/login", intentHref));
  }
  if (!result.ok) redirect("/dashboard?enrollment=unavailable");

  revalidatePath("/dashboard");
  redirect(destination);
}
