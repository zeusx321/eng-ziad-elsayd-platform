import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidUuid } from "@/lib/lessons/validation";

export interface StudentVideoActivityContent {
  isAvailable: boolean;
  videoUrl: string | null;
  streamUid: string | null;
  pretext: string | null;
  posttext: string | null;
}

export interface StudentLessonSummaryContent {
  isAvailable: boolean;
  writtenSummary: {
    id: string;
    title: string | null;
    content: string;
    format: "markdown" | "plain_text";
  } | null;
  notebooklmVideo: {
    videoUrl: string | null;
    streamUid: string | null;
    pretext: string | null;
    posttext: string | null;
  } | null;
}

export interface StudentLessonResourceItem {
  id: string;
  resourceType: "explanation_pdf" | "questions_pdf";
  title: string | null;
  fileUrl: string | null;
  displayOrder: number;
}

export interface StudentLessonContent {
  lessonId: string;
  explanationVideo: StudentVideoActivityContent;
  solutionVideo: StudentVideoActivityContent;
  lessonSummary: StudentLessonSummaryContent;
  resources: StudentLessonResourceItem[];
}

const EMPTY_VIDEO: StudentVideoActivityContent = {
  isAvailable: false,
  videoUrl: null,
  streamUid: null,
  pretext: null,
  posttext: null,
};

export function createEmptyLessonContent(lessonId: string): StudentLessonContent {
  return {
    lessonId,
    explanationVideo: { ...EMPTY_VIDEO },
    solutionVideo: { ...EMPTY_VIDEO },
    lessonSummary: {
      isAvailable: false,
      writtenSummary: null,
      notebooklmVideo: null,
    },
    resources: [],
  };
}

/**
 * Defense-in-depth sanitizer for markdown/plain-text fields rendered in the UI.
 * Strips raw HTML script/iframe tags and javascript: URIs to prevent XSS.
 */
export function sanitizeLessonText(input: string | null | undefined): string | null {
  if (typeof input !== "string") return null;
  const cleaned = input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript\s*:/gi, "")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function parseVideoActivity(raw: unknown): StudentVideoActivityContent {
  const rec = asRecord(raw);
  if (!rec || rec.is_available !== true) {
    return { ...EMPTY_VIDEO };
  }
  return {
    isAvailable: true,
    videoUrl: asString(rec.video_url),
    streamUid: asString(rec.stream_uid),
    pretext: sanitizeLessonText(asString(rec.pretext)),
    posttext: sanitizeLessonText(asString(rec.posttext)),
  };
}

function isMissingRpcError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "PGRST202" || error.code === "42883") return true;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes("could not find the function") ||
    (msg.includes("function") && msg.includes("does not exist"))
  );
}

/**
 * Secure server-side student lesson content resolver.
 * Delegates authorization, publication, availability window, and progression checks
 * to `public.get_student_lesson_content(p_lesson_id)`.
 *
 * When `allowLegacyFallback` is true AND the Phase 1 migration is not yet applied
 * (RPC missing in schema cache), falls back to reading legacy `lessons.video_url`
 * and `lessons.solution_url` ONLY for callers that already verified access.
 */
export async function getStudentLessonContent(
  supabase: SupabaseClient,
  lessonId: string,
  options?: { allowLegacyFallback?: boolean }
): Promise<StudentLessonContent> {
  if (!isValidUuid(lessonId)) {
    return createEmptyLessonContent(lessonId);
  }

  const { data, error } = await supabase.rpc("get_student_lesson_content", {
    p_lesson_id: lessonId,
  });

  if (error) {
    if (options?.allowLegacyFallback && isMissingRpcError(error)) {
      const { data: legacyLesson } = await supabase
        .from("lessons")
        .select("video_url, solution_url")
        .eq("id", lessonId)
        .maybeSingle();

      const fallback = createEmptyLessonContent(lessonId);
      const videoUrl = asString(legacyLesson?.video_url);
      const solutionUrl = asString(legacyLesson?.solution_url);

      if (videoUrl) {
        fallback.explanationVideo = {
          isAvailable: true,
          videoUrl,
          streamUid: null,
          pretext: null,
          posttext: null,
        };
      }
      if (solutionUrl) {
        fallback.solutionVideo = {
          isAvailable: true,
          videoUrl: solutionUrl,
          streamUid: null,
          pretext: null,
          posttext: null,
        };
      }
      return fallback;
    }
    return createEmptyLessonContent(lessonId);
  }

  if (!data) {
    return createEmptyLessonContent(lessonId);
  }

  const root = asRecord(data);
  if (!root) {
    return createEmptyLessonContent(lessonId);
  }

  const summaryRaw = asRecord(root.lesson_summary);
  const writtenRaw = summaryRaw ? asRecord(summaryRaw.written_summary) : null;
  const notebookRaw = summaryRaw ? asRecord(summaryRaw.notebooklm_video) : null;

  const summaryAvailable = summaryRaw?.is_available === true;
  const writtenContent = writtenRaw ? sanitizeLessonText(asString(writtenRaw.content)) : null;

  const resourcesRaw = Array.isArray(root.resources) ? root.resources : [];
  const resources: StudentLessonResourceItem[] = [];
  for (const item of resourcesRaw) {
    const r = asRecord(item);
    if (!r) continue;
    const id = asString(r.id);
    const resourceType = asString(r.resource_type);
    if (
      !id ||
      (resourceType !== "explanation_pdf" && resourceType !== "questions_pdf")
    ) {
      continue;
    }
    resources.push({
      id,
      resourceType,
      title: sanitizeLessonText(asString(r.title)),
      fileUrl: asString(r.file_url) ?? asString(r.url),
      displayOrder: typeof r.display_order === "number" ? r.display_order : 0,
    });
  }

  return {
    lessonId,
    explanationVideo: parseVideoActivity(root.explanation_video),
    solutionVideo: parseVideoActivity(root.solution_video),
    lessonSummary: {
      isAvailable: summaryAvailable,
      writtenSummary:
        summaryAvailable && writtenRaw && writtenContent
          ? {
              id: asString(writtenRaw.id) ?? "",
              title: sanitizeLessonText(asString(writtenRaw.title)),
              content: writtenContent,
              format: writtenRaw.format === "plain_text" ? "plain_text" : "markdown",
            }
          : null,
      notebooklmVideo:
        summaryAvailable && notebookRaw
          ? {
              videoUrl: asString(notebookRaw.video_url),
              streamUid: asString(notebookRaw.stream_uid),
              pretext: sanitizeLessonText(asString(notebookRaw.pretext)),
              posttext: sanitizeLessonText(asString(notebookRaw.posttext)),
            }
          : null,
    },
    resources,
  };
}

/**
 * Public YouTube preview resolver for `/resources/[track]/[unitNumber]/[lessonNumber]`
 * when `isFreeUnit === true`. Never returns paid unit videos, summaries, or PDFs.
 */
export async function getPublicFreeLessonPreview(
  supabase: SupabaseClient,
  lessonId: string,
  isFreeUnit: boolean
): Promise<{ explanationVideoUrl: string | null; solutionVideoUrl: string | null }> {
  if (!isFreeUnit || !isValidUuid(lessonId)) {
    return { explanationVideoUrl: null, solutionVideoUrl: null };
  }

  const { data, error } = await supabase.rpc("get_public_free_lesson_preview", {
    p_lesson_id: lessonId,
  });

  if (error) {
    if (isMissingRpcError(error)) {
      const { data: legacyLesson } = await supabase
        .from("lessons")
        .select("video_url, solution_url")
        .eq("id", lessonId)
        .maybeSingle();

      return {
        explanationVideoUrl: asString(legacyLesson?.video_url),
        solutionVideoUrl: asString(legacyLesson?.solution_url),
      };
    }
    return { explanationVideoUrl: null, solutionVideoUrl: null };
  }

  const rec = asRecord(data);
  return {
    explanationVideoUrl: rec ? asString(rec.explanation_video_url) : null,
    solutionVideoUrl: rec ? asString(rec.solution_video_url) : null,
  };
}
