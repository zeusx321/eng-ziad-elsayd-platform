import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getStudentLearningTimeSummary,
  recordLearningTimeInterval,
  validateLearningIntervalInput,
} from "@/lib/student/learning-time";
import { getStudentDashboardData } from "@/lib/student/dashboard-data";

const COURSE_ID = "11111111-1111-4111-8111-111111111111";
const FREE_SECTION_ID = "22222222-2222-4222-8222-222222222222";
const PAID_SECTION_ID = "33333333-3333-4333-8333-333333333333";
const FREE_LESSON_ID = "44444444-4444-4444-8444-444444444444";
const PAID_LESSON_ID = "55555555-5555-4555-8555-555555555555";
const STUDENT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STUDENT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

interface SessionRow {
  id: string;
  studentId: string;
  courseId: string;
  sectionId: string;
  lessonId: string;
  activityType: string;
  sessionToken: string;
  lastSeq: number;
  activityDate: string;
  lastActiveMs: number;
  activeSeconds: number;
}

/**
 * Stateful in-memory simulator of the hardened `record_learning_interval` and
 * `get_student_learning_time_summary` Supabase RPCs, plus dashboard queries.
 */
class SimulatedLearningDb {
  public sessions: SessionRow[] = [];
  public nowMs = Date.parse("2026-11-29T10:00:00.000Z");

  private getCairoDate(ms: number): string {
    // Africa/Cairo is UTC+2
    return new Date(ms + 2 * 3600 * 1000).toISOString().slice(0, 10);
  }

  public clientFor(
    userId: string | null,
    entitledSections: Set<string>
  ): SupabaseClient {
    const getCairoDate = (ms: number) => this.getCairoDate(ms);
    const sessions = this.sessions;
    const getNowMs = () => this.nowMs;

    const mock = {
      auth: {
        async getUser() {
          return userId
            ? { data: { user: { id: userId, user_metadata: {} } }, error: null }
            : { data: { user: null }, error: null };
        },
      },
      async rpc(name: string, params?: Record<string, unknown>) {
        if (!userId) {
          return { data: null, error: { message: "Unauthenticated" } };
        }

        const nowMs = getNowMs();
        if (name === "get_student_learning_time_summary") {
          const today = getCairoDate(nowMs);
          let totalSeconds = 0;
          let todaySeconds = 0;
          for (const s of sessions) {
            if (s.studentId !== userId) continue;
            totalSeconds += s.activeSeconds;
            if (s.activityDate === today) {
              todaySeconds += s.activeSeconds;
            }
          }
          return {
            data: [{ total_seconds: totalSeconds, today_seconds: todaySeconds }],
            error: null,
          };
        }

        if (name === "record_learning_interval") {
          const pCourseId = String(params?.p_course_id ?? "");
          const pSectionId = String(params?.p_section_id ?? "");
          const pLessonId = String(params?.p_lesson_id ?? "");
          const pActivityType = String(params?.p_activity_type ?? "");
          const pToken = String(params?.p_session_token ?? "");
          const pSeq = Number(params?.p_seq ?? -1);
          const pDelta = Number(params?.p_delta_seconds ?? -1);

          const validPair =
            (pSectionId === FREE_SECTION_ID && pLessonId === FREE_LESSON_ID) ||
            (pSectionId === PAID_SECTION_ID && pLessonId === PAID_LESSON_ID);
          if (pCourseId !== COURSE_ID || !validPair) {
            return {
              data: null,
              error: { message: "Lesson or course not found or unpublished" },
            };
          }

          if (!entitledSections.has(pSectionId)) {
            return {
              data: null,
              error: { message: "Forbidden: no active access to this unit" },
            };
          }

          const today = getCairoDate(nowMs);
          const existing = sessions.find(
            (s) => s.studentId === userId && s.sessionToken === pToken
          );

          if (!existing) {
            const created: SessionRow = {
              id: `sess-${sessions.length + 1}`,
              studentId: userId,
              courseId: pCourseId,
              sectionId: pSectionId,
              lessonId: pLessonId,
              activityType: pActivityType,
              sessionToken: pToken,
              lastSeq: 0,
              activityDate: today,
              lastActiveMs: nowMs,
              activeSeconds: 0,
            };
            sessions.push(created);
            return {
              data: [
                {
                  accepted: true,
                  session_expired: false,
                  session_id: created.id,
                  active_seconds: 0,
                },
              ],
              error: null,
            };
          }

          if (
            existing.courseId !== pCourseId ||
            existing.sectionId !== pSectionId ||
            existing.lessonId !== pLessonId ||
            existing.activityType !== pActivityType
          ) {
            return {
              data: null,
              error: { message: "Session token binding mismatch" },
            };
          }

          if (pSeq === 0 || pSeq <= existing.lastSeq || pDelta === 0) {
            return {
              data: [
                {
                  accepted: false,
                  session_expired: false,
                  session_id: existing.id,
                  active_seconds: existing.activeSeconds,
                },
              ],
              error: null,
            };
          }

          const idleSeconds = Math.floor((nowMs - existing.lastActiveMs) / 1000);
          if (idleSeconds > 300) {
            return {
              data: [
                {
                  accepted: false,
                  session_expired: true,
                  session_id: existing.id,
                  active_seconds: existing.activeSeconds,
                },
              ],
              error: null,
            };
          }

          const globalLastMs = sessions
            .filter((s) => s.studentId === userId)
            .reduce((max, s) => Math.max(max, s.lastActiveMs), existing.lastActiveMs);
          const elapsedGlobal = Math.max(
            0,
            Math.round((nowMs - globalLastMs) / 1000)
          );
          const credited = Math.min(pDelta, Math.min(60, elapsedGlobal));

          if (credited <= 0) {
            existing.lastSeq = pSeq;
            return {
              data: [
                {
                  accepted: false,
                  session_expired: false,
                  session_id: existing.id,
                  active_seconds: existing.activeSeconds,
                },
              ],
              error: null,
            };
          }

          existing.lastSeq = pSeq;
          existing.lastActiveMs = nowMs;
          existing.activeSeconds = Math.min(86400, existing.activeSeconds + credited);

          return {
            data: [
              {
                accepted: true,
                session_expired: false,
                session_id: existing.id,
                active_seconds: existing.activeSeconds,
              },
            ],
            error: null,
          };
        }

        return { data: null, error: { message: "Unknown RPC" } };
      },
      from() {
        const builder = {
          select() {
            return builder;
          },
          eq() {
            return builder;
          },
          in() {
            return builder;
          },
          order() {
            return builder;
          },
          limit() {
            return builder;
          },
          async maybeSingle() {
            return { data: null, error: null };
          },
          then(resolve: (value: { data: unknown[]; error: null }) => void) {
            resolve({ data: [], error: null });
          },
        };
        return builder;
      },
    };

    return mock as unknown as SupabaseClient;
  }
}

test("Integration: session init, 30s intervals, duplicate seq, concurrency, expiry, unauthorized access, and dashboard summary", async () => {
  const db = new SimulatedLearningDb();
  const studentA = db.clientFor(STUDENT_A, new Set([FREE_SECTION_ID]));
  const studentB = db.clientFor(STUDENT_B, new Set([FREE_SECTION_ID]));
  const anon = db.clientFor(null, new Set());

  const tokenA1 = "integration-token-a1-123456";
  const tokenA2 = "integration-token-a2-123456";

  // 1. Unauthorized: anon & unentitled paid unit are rejected
  const anonAttempt = await recordLearningTimeInterval(anon, {
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA1,
    seq: 0,
    deltaSeconds: 0,
  });
  assert.equal(anonAttempt.ok, false);
  if (!anonAttempt.ok) assert.equal(anonAttempt.status, 401);

  const paidAttempt = await recordLearningTimeInterval(studentA, {
    courseId: COURSE_ID,
    sectionId: PAID_SECTION_ID,
    lessonId: PAID_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA1,
    seq: 0,
    deltaSeconds: 0,
  });
  assert.equal(paidAttempt.ok, false);
  if (!paidAttempt.ok) assert.equal(paidAttempt.status, 403);

  // 2. Session initialization (seq = 0 -> 0 seconds credited)
  const validInit = validateLearningIntervalInput({
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA1,
    seq: 0,
    deltaSeconds: 0,
  });
  assert.equal(validInit.ok, true);
  if (!validInit.ok) return;

  const initRes = await recordLearningTimeInterval(studentA, validInit.data);
  assert.deepEqual(initRes, {
    ok: true,
    accepted: true,
    sessionExpired: false,
    sessionId: "sess-1",
    activeSeconds: 0,
  });

  // 3. 30-second interval
  db.nowMs += 30_000;
  const interval1 = await recordLearningTimeInterval(studentA, {
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA1,
    seq: 1,
    deltaSeconds: 30,
  });
  assert.deepEqual(interval1, {
    ok: true,
    accepted: true,
    sessionExpired: false,
    sessionId: "sess-1",
    activeSeconds: 30,
  });

  // 4. Duplicate / replayed request with same seq=1 -> rejected without double-counting
  const duplicateRes = await recordLearningTimeInterval(studentA, {
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA1,
    seq: 1,
    deltaSeconds: 30,
  });
  assert.deepEqual(duplicateRes, {
    ok: true,
    accepted: false,
    sessionExpired: false,
    sessionId: "sess-1",
    activeSeconds: 30,
  });

  // 5. Concurrent second session token (another tab) right after -> 0s wall-clock elapsed -> not inflated
  await recordLearningTimeInterval(studentA, {
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA2,
    seq: 0,
    deltaSeconds: 0,
  });
  const concurrentOverlap = await recordLearningTimeInterval(studentA, {
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA2,
    seq: 1,
    deltaSeconds: 30,
  });
  assert.equal(concurrentOverlap.ok, true);
  if (concurrentOverlap.ok) {
    assert.equal(concurrentOverlap.accepted, false);
    assert.equal(concurrentOverlap.activeSeconds, 0);
  }

  // 6. Session expiry after > 5 minutes of inactivity
  db.nowMs += 301_000;
  const expiredRes = await recordLearningTimeInterval(studentA, {
    courseId: COURSE_ID,
    sectionId: FREE_SECTION_ID,
    lessonId: FREE_LESSON_ID,
    activityType: "explanation_video",
    sessionToken: tokenA1,
    seq: 2,
    deltaSeconds: 30,
  });
  assert.deepEqual(expiredRes, {
    ok: true,
    accepted: false,
    sessionExpired: true,
    sessionId: "sess-1",
    activeSeconds: 30,
  });

  // 7. Dashboard summary & cross-user isolation
  const summaryA = await getStudentLearningTimeSummary(studentA);
  assert.deepEqual(summaryA, { totalSeconds: 30, todaySeconds: 30 });

  const dashboardA = await getStudentDashboardData(
    studentA,
    { id: STUDENT_A, email: "a@example.com", user_metadata: {} } as never,
    null
  );
  assert.deepEqual(dashboardA.learningTime, {
    totalSeconds: 30,
    todaySeconds: 30,
  });

  const summaryB = await getStudentLearningTimeSummary(studentB);
  assert.deepEqual(summaryB, { totalSeconds: 0, todaySeconds: 0 });
});
