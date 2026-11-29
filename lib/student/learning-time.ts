import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidUuid } from "@/lib/lessons/validation";

export const LEARNING_ACTIVITY_TYPES = [
  "explanation_video",
  "solution_video",
  "interactive_lesson",
  "practice",
  "quiz",
] as const;

export type LearningActivityType = (typeof LEARNING_ACTIVITY_TYPES)[number];

export interface LearningIntervalInput {
  courseId: string;
  sectionId: string;
  lessonId: string;
  activityType: LearningActivityType;
  sessionToken: string;
  seq: number;
  deltaSeconds: number;
}

export interface LearningTimeSummary {
  totalSeconds: number;
  todaySeconds: number;
}

export type RecordLearningIntervalResult =
  | {
      ok: true;
      accepted: boolean;
      sessionExpired: boolean;
      sessionId: string | null;
      activeSeconds: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

const SESSION_TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

export function isValidLearningActivityType(
  value: unknown
): value is LearningActivityType {
  return (
    typeof value === "string" &&
    (LEARNING_ACTIVITY_TYPES as readonly string[]).includes(value)
  );
}

/**
 * Validates and normalizes an incoming learning-time heartbeat payload.
 */
export function validateLearningIntervalInput(
  raw: unknown
): { ok: true; data: LearningIntervalInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Invalid request body." };
  }

  const body = raw as Record<string, unknown>;
  const courseId = typeof body.courseId === "string" ? body.courseId.trim() : "";
  const sectionId =
    typeof body.sectionId === "string" ? body.sectionId.trim() : "";
  const lessonId = typeof body.lessonId === "string" ? body.lessonId.trim() : "";
  const sessionToken =
    typeof body.sessionToken === "string" ? body.sessionToken.trim() : "";
  const activityType = body.activityType;
  const seq = body.seq;
  const deltaSeconds = body.deltaSeconds;

  if (!isValidUuid(courseId) || !isValidUuid(sectionId) || !isValidUuid(lessonId)) {
    return { ok: false, error: "Invalid course, section, or lesson ID." };
  }

  if (!isValidLearningActivityType(activityType)) {
    return { ok: false, error: "Invalid learning activity type." };
  }

  if (!SESSION_TOKEN_REGEX.test(sessionToken)) {
    return { ok: false, error: "Invalid session token." };
  }

  if (typeof seq !== "number" || !Number.isInteger(seq) || seq < 0) {
    return { ok: false, error: "Invalid sequence number." };
  }

  if (
    typeof deltaSeconds !== "number" ||
    !Number.isInteger(deltaSeconds) ||
    deltaSeconds < 0 ||
    deltaSeconds > 60
  ) {
    return { ok: false, error: "Invalid interval duration." };
  }

  return {
    ok: true,
    data: {
      courseId,
      sectionId,
      lessonId,
      activityType,
      sessionToken,
      seq,
      deltaSeconds,
    },
  };
}

/**
 * Server-side wrapper around the hardened `record_learning_interval` RPC.
 */
export async function recordLearningTimeInterval(
  supabase: SupabaseClient,
  input: LearningIntervalInput
): Promise<RecordLearningIntervalResult> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, status: 401, error: "Unauthenticated." };
  }

  const { data, error } = await supabase.rpc("record_learning_interval", {
    p_course_id: input.courseId,
    p_section_id: input.sectionId,
    p_lesson_id: input.lessonId,
    p_activity_type: input.activityType,
    p_session_token: input.sessionToken,
    p_seq: input.seq,
    p_delta_seconds: input.deltaSeconds,
  });

  if (error) {
    const message = error.message || "Unable to record learning interval.";
    if (message.includes("Unauthenticated")) {
      return { ok: false, status: 401, error: message };
    }
    if (message.includes("Forbidden")) {
      return { ok: false, status: 403, error: message };
    }
    if (
      message.includes("Invalid") ||
      message.includes("not found") ||
      message.includes("mismatch")
    ) {
      return { ok: false, status: 400, error: message };
    }
    return { ok: false, status: 500, error: message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: true,
    accepted: Boolean(row?.accepted),
    sessionExpired: Boolean(row?.session_expired),
    sessionId: typeof row?.session_id === "string" ? row.session_id : null,
    activeSeconds:
      typeof row?.active_seconds === "number" ? row.active_seconds : 0,
  };
}

/**
 * Fetches total and today's (Africa/Cairo) learning time via the aggregate RPC.
 */
export async function getStudentLearningTimeSummary(
  supabase: SupabaseClient
): Promise<LearningTimeSummary> {
  if (typeof supabase.rpc !== "function") {
    return { totalSeconds: 0, todaySeconds: 0 };
  }

  const { data, error } = await supabase.rpc(
    "get_student_learning_time_summary"
  );

  if (error || !data) {
    return { totalSeconds: 0, todaySeconds: 0 };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const totalSeconds = Number(row?.total_seconds ?? 0);
  const todaySeconds = Number(row?.today_seconds ?? 0);

  return {
    totalSeconds:
      Number.isFinite(totalSeconds) && totalSeconds > 0
        ? Math.floor(totalSeconds)
        : 0,
    todaySeconds:
      Number.isFinite(todaySeconds) && todaySeconds > 0
        ? Math.floor(todaySeconds)
        : 0,
  };
}

/**
 * Formats seconds into an Arabic learning duration string (e.g. "12 ساعة و30 دقيقة", "45 دقيقة", "0 دقيقة").
 */
export function formatLearningDurationAr(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return "0 دقيقة";
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes <= 0) {
    return "أقل من دقيقة";
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} دقيقة`;
  }
  if (minutes === 0) {
    return `${hours} ساعة`;
  }
  return `${hours} ساعة و${minutes} دقيقة`;
}
