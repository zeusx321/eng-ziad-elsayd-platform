import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  buildAuthHref,
  buildFreeEnrollmentIntentHref,
  buildUnitDashboardHref,
} from "@/lib/auth/redirects";
import { isValidUuid } from "@/lib/lessons/validation";
import { enrollCurrentStudentInFreeUnit } from "@/lib/student/enroll-free-unit";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const courseId = searchParams.get("courseId") ?? "";
  const sectionId = searchParams.get("sectionId") ?? "";
  const lesson = searchParams.get("lesson");

  if (!isValidUuid(courseId) || !isValidUuid(sectionId)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const lessonId = lesson && isValidUuid(lesson) ? lesson : null;
  const intentHref = buildFreeEnrollmentIntentHref({
    courseId,
    sectionId,
    lessonId,
  });
  const destination = buildUnitDashboardHref({
    courseId,
    sectionId,
    lessonId,
  });
  if (!intentHref || !destination) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const supabase = await createClient();
  const result = await enrollCurrentStudentInFreeUnit(
    supabase,
    courseId,
    sectionId
  );

  if (!result.ok && result.reason === "unauthenticated") {
    return NextResponse.redirect(
      new URL(buildAuthHref("/login", intentHref), origin)
    );
  }
  if (!result.ok && result.reason === "not_enrollable") {
    return new NextResponse("Not Found", { status: 404 });
  }
  if (!result.ok) {
    return NextResponse.redirect(
      new URL("/dashboard?enrollment=unavailable", origin)
    );
  }

  revalidatePath("/dashboard");
  return NextResponse.redirect(new URL(destination, origin));
}
