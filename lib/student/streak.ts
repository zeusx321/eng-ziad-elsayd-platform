import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidUuid } from "@/lib/lessons/validation";

export const CAIRO_TIMEZONE = "Africa/Cairo";
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const cairoDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CAIRO_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns the calendar date (YYYY-MM-DD) in the Africa/Cairo timezone.
 */
export function getCairoActivityDate(now: Date = new Date()): string {
  const parts = cairoDateFormatter.formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Unable to format Africa/Cairo activity date.");
  }

  return `${year}-${month}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD calendar date by `deltaDays` without local timezone drift.
 */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return utc.toISOString().slice(0, 10);
}

export interface StreakCalculationResult {
  currentStreak: number;
  activeToday: boolean;
}

/**
 * Calculates the current consecutive-day streak from activity dates.
 * Preserves yesterday's streak until the end of today in Africa/Cairo;
 * resets to 0 once a full day is missed.
 */
export function calculateCurrentStreak(
  activityDates: readonly string[],
  now: Date = new Date()
): StreakCalculationResult {
  const dateSet = new Set<string>();
  for (const raw of activityDates) {
    const trimmed = typeof raw === "string" ? raw.trim().slice(0, 10) : "";
    if (ISO_DATE_REGEX.test(trimmed)) {
      dateSet.add(trimmed);
    }
  }

  const today = getCairoActivityDate(now);
  const yesterday = shiftIsoDate(today, -1);
  const activeToday = dateSet.has(today);

  if (!activeToday && !dateSet.has(yesterday)) {
    return { currentStreak: 0, activeToday: false };
  }

  let currentStreak = 0;
  let cursor = activeToday ? today : yesterday;

  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftIsoDate(cursor, -1);
  }

  return { currentStreak, activeToday };
}

export type RecordActivityDayResult =
  | { ok: true; activityDate: string }
  | { ok: false; error: string };

/**
 * Idempotently records a genuine learning activity day for `studentId`
 * using the server clock in Africa/Cairo.
 */
export async function recordStudentActivityDay(
  supabase: SupabaseClient,
  studentId: string,
  now: Date = new Date()
): Promise<RecordActivityDayResult> {
  if (!isValidUuid(studentId)) {
    return { ok: false, error: "Invalid student ID." };
  }

  const activityDate = getCairoActivityDate(now);
  const { error } = await supabase
    .from("student_activity_days")
    .upsert(
      {
        student_id: studentId,
        activity_date: activityDate,
      },
      { onConflict: "student_id,activity_date", ignoreDuplicates: true }
    );

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, activityDate };
}

/**
 * Fetches `student_activity_days` for a student and returns the computed streak.
 */
export async function getStudentStreak(
  supabase: SupabaseClient,
  studentId: string,
  now: Date = new Date()
): Promise<StreakCalculationResult> {
  if (!isValidUuid(studentId)) {
    return { currentStreak: 0, activeToday: false };
  }

  const { data, error } = await supabase
    .from("student_activity_days")
    .select("activity_date")
    .eq("student_id", studentId)
    .order("activity_date", { ascending: false })
    .limit(365);

  if (error || !data) {
    return { currentStreak: 0, activeToday: false };
  }

  const dates = (data as Array<{ activity_date: string }>).map(
    (row) => row.activity_date
  );
  return calculateCurrentStreak(dates, now);
}
