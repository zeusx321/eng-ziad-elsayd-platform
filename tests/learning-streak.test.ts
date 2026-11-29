import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calculateCurrentStreak,
  getCairoActivityDate,
  recordStudentActivityDay,
} from "@/lib/student/streak";
import { completeAuthenticatedStudentLesson } from "@/lib/student/lesson-completion";

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const COURSE_ID = "22222222-2222-4222-8222-222222222222";
const SECTION_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_ID = "44444444-4444-4444-8444-444444444444";

test("getCairoActivityDate respects Africa/Cairo midnight boundary (UTC+2)", () => {
  // 2026-11-28 21:59:59 UTC == 2026-11-28 23:59:59 Africa/Cairo
  const beforeCairoMidnight = new Date("2026-11-28T21:59:59.000Z");
  assert.equal(getCairoActivityDate(beforeCairoMidnight), "2026-11-28");

  // 2026-11-28 22:00:00 UTC == 2026-11-29 00:00:00 Africa/Cairo
  const atCairoMidnight = new Date("2026-11-28T22:00:00.000Z");
  assert.equal(getCairoActivityDate(atCairoMidnight), "2026-11-29");
});

test("calculateCurrentStreak counts consecutive days and deduplicates same-day events", () => {
  const now = new Date("2026-11-29T12:00:00.000Z");
  const result = calculateCurrentStreak(
    ["2026-11-29", "2026-11-29", "2026-11-28", "2026-11-27", "2026-11-25"],
    now
  );
  assert.deepEqual(result, { currentStreak: 3, activeToday: true });
});

test("calculateCurrentStreak preserves yesterday's streak until end of today, then resets on missed day", () => {
  const now = new Date("2026-11-29T21:59:59.000Z"); // 23:59:59 Cairo on 2026-11-29
  const preserved = calculateCurrentStreak(["2026-11-28", "2026-11-27"], now);
  assert.deepEqual(preserved, { currentStreak: 2, activeToday: false });

  const afterMissedDay = new Date("2026-11-29T22:00:00.000Z"); // 00:00:00 Cairo on 2026-11-30
  const reset = calculateCurrentStreak(
    ["2026-11-28", "2026-11-27"],
    afterMissedDay
  );
  assert.deepEqual(reset, { currentStreak: 0, activeToday: false });
});

interface MockUpsertCall {
  table: string;
  payload: Record<string, unknown>;
  options: Record<string, unknown> | undefined;
}

function createMockSupabase(options: {
  userId: string | null;
  hasAccess: boolean;
}) {
  const upserts: MockUpsertCall[] = [];

  const mock = {
    auth: {
      async getUser() {
        return options.userId
          ? { data: { user: { id: options.userId } }, error: null }
          : { data: { user: null }, error: null };
      },
    },
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const builder = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          filters[col] = val;
          return builder;
        },
        in() {
          return builder;
        },
        async maybeSingle() {
          if (table === "lessons") {
            return {
              data: {
                id: LESSON_ID,
                course_id: COURSE_ID,
                section_id: SECTION_ID,
                is_published: true,
              },
              error: null,
            };
          }
          if (table === "course_sections") {
            return {
              data: {
                id: SECTION_ID,
                course_id: COURSE_ID,
                is_free: options.hasAccess,
              },
              error: null,
            };
          }
          if (table === "student_unit_enrollments") {
            return {
              data: options.hasAccess ? { id: "enr-1" } : null,
              error: null,
            };
          }
          return { data: null, error: null };
        },
        then(resolve: (value: { data: unknown[]; error: null }) => void) {
          resolve({ data: [], error: null });
        },
        async upsert(
          payload: Record<string, unknown>,
          upsertOptions?: Record<string, unknown>
        ) {
          upserts.push({ table, payload, options: upsertOptions });
          return { data: null, error: null };
        },
      };
      return builder;
    },
  };

  return { supabase: mock as unknown as SupabaseClient, upserts };
}

test("completeAuthenticatedStudentLesson rejects unauthenticated and unauthorized requests", async () => {
  const unauth = createMockSupabase({ userId: null, hasAccess: false });
  const unauthRes = await completeAuthenticatedStudentLesson(
    unauth.supabase,
    LESSON_ID
  );
  assert.deepEqual(unauthRes, { ok: false, reason: "unauthenticated" });
  assert.equal(unauth.upserts.length, 0);

  const forbidden = createMockSupabase({ userId: STUDENT_ID, hasAccess: false });
  const forbiddenRes = await completeAuthenticatedStudentLesson(
    forbidden.supabase,
    LESSON_ID
  );
  assert.deepEqual(forbiddenRes, { ok: false, reason: "forbidden" });
  assert.equal(forbidden.upserts.length, 0);
});

test("completeAuthenticatedStudentLesson records lesson_progress and idempotent student_activity_days", async () => {
  const authorized = createMockSupabase({ userId: STUDENT_ID, hasAccess: true });
  const now = new Date("2026-11-28T22:30:00.000Z"); // 2026-11-29 00:30:00 Africa/Cairo

  const res = await completeAuthenticatedStudentLesson(
    authorized.supabase,
    LESSON_ID,
    now
  );

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.activityDate, "2026-11-29");
  }

  assert.equal(authorized.upserts.length, 2);
  assert.equal(authorized.upserts[0].table, "lesson_progress");
  assert.equal(authorized.upserts[0].payload.student_id, STUDENT_ID);
  assert.equal(authorized.upserts[0].payload.lesson_id, LESSON_ID);

  assert.equal(authorized.upserts[1].table, "student_activity_days");
  assert.deepEqual(authorized.upserts[1].payload, {
    student_id: STUDENT_ID,
    activity_date: "2026-11-29",
  });
  assert.deepEqual(authorized.upserts[1].options, {
    onConflict: "student_id,activity_date",
    ignoreDuplicates: true,
  });

  // Duplicate event on the same day remains idempotent
  const dup = await recordStudentActivityDay(authorized.supabase, STUDENT_ID, now);
  assert.deepEqual(dup, { ok: true, activityDate: "2026-11-29" });
});
