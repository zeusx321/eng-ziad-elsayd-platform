import { notFound, redirect } from "next/navigation";
import { buildUnitDashboardHref } from "@/lib/auth/redirects";
import { isValidUuid } from "@/lib/lessons/validation";

export default async function LegacyUnitRoute({
  params,
  searchParams,
}: {
  params: Promise<{ courseId: string; sectionId: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { courseId, sectionId } = await params;
  const lesson = (await searchParams).lesson;
  if (!isValidUuid(courseId) || !isValidUuid(sectionId)) notFound();
  const href = buildUnitDashboardHref({
    courseId,
    sectionId,
    lessonId: lesson && isValidUuid(lesson) ? lesson : null,
  });
  if (!href) notFound();
  redirect(href);
}
