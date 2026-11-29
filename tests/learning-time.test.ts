import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatLearningDurationAr,
  getStudentLearningTimeSummary,
  recordLearningTimeInterval,
  validateLearningIntervalInput,
} from "@/lib/student/learning-time";
import { ActiveLearningSessionTracker } from "@/lib/student/learning-tracker-core";

const COURSE_ID = "11111111-1111-4111-8111-111111111111";
const SECTION_ID = "22222222-2222-4222-8222-222222222222";
const LESSON_ID = "33333333-3333-4333-8333-333333333333";
const VALID_TOKEN = "session-token-1234567890";

test("validateLearningIntervalInput rejects invalid activity types, tokens, durations, and IDs", () => {
  assert.equal(validateLearningIntervalInput(null).ok, false);
  assert.equal(
    validateLearningIntervalInput({
      courseId: "not-a-uuid",
      sectionId: SECTION_ID,
      lessonId: LESSON_ID,
      activityType: "explanation_video",
      sessionToken: VALID_TOKEN,
      seq: 0,
      deltaSeconds: 0,
    }).ok,
    false
  );
  assert.equal(
    validateLearningIntervalInput({
      courseId: COURSE_ID,
      sectionId: SECTION_ID,
      lessonId: LESSON_ID,
      activityType: "dashboard_browsing",
      sessionToken: VALID_TOKEN,
      seq: 1,
      deltaSeconds: 30,
    }).ok,
    false
  );
  assert.equal(
    validateLearningIntervalInput({
      courseId: COURSE_ID,
      sectionId: SECTION_ID,
      lessonId: LESSON_ID,
      activityType: "explanation_video",
      sessionToken: "short",
      seq: 1,
      deltaSeconds: 30,
    }).ok,
    false
  );
  assert.equal(
    validateLearningIntervalInput({
      courseId: COURSE_ID,
      sectionId: SECTION_ID,
      lessonId: LESSON_ID,
      activityType: "explanation_video",
      sessionToken: VALID_TOKEN,
      seq: 1,
      deltaSeconds: 61,
    }).ok,
    false
  );
  assert.equal(
    validateLearningIntervalInput({
      courseId: COURSE_ID,
      sectionId: SECTION_ID,
      lessonId: LESSON_ID,
      activityType: "quiz",
      sessionToken: VALID_TOKEN,
      seq: 1,
      deltaSeconds: 30,
    }).ok,
    true
  );
});

test("recordLearningTimeInterval rejects unauthenticated & unauthorized requests and passes valid RPC", async () => {
  const unauthSupabase = {
    auth: {
      async getUser() {
        return { data: { user: null }, error: null };
      },
    },
  } as unknown as SupabaseClient;

  const unauthRes = await recordLearningTimeInterval(unauthSupabase, {
    courseId: COURSE_ID,
    sectionId: SECTION_ID,
    lessonId: LESSON_ID,
    activityType: "explanation_video",
    sessionToken: VALID_TOKEN,
    seq: 0,
    deltaSeconds: 0,
  });
  assert.deepEqual(unauthRes, {
    ok: false,
    status: 401,
    error: "Unauthenticated.",
  });

  const forbiddenSupabase = {
    auth: {
      async getUser() {
        return { data: { user: { id: "user-1" } }, error: null };
      },
    },
    async rpc() {
      return {
        data: null,
        error: { message: "Forbidden: no active access to this unit" },
      };
    },
  } as unknown as SupabaseClient;

  const forbiddenRes = await recordLearningTimeInterval(forbiddenSupabase, {
    courseId: COURSE_ID,
    sectionId: SECTION_ID,
    lessonId: LESSON_ID,
    activityType: "explanation_video",
    sessionToken: VALID_TOKEN,
    seq: 1,
    deltaSeconds: 30,
  });
  assert.equal(forbiddenRes.ok, false);
  if (!forbiddenRes.ok) {
    assert.equal(forbiddenRes.status, 403);
  }

  let capturedRpcName = "";
  let capturedParams: Record<string, unknown> = {};
  const okSupabase = {
    auth: {
      async getUser() {
        return { data: { user: { id: "user-1" } }, error: null };
      },
    },
    async rpc(name: string, params: Record<string, unknown>) {
      capturedRpcName = name;
      capturedParams = params;
      return {
        data: [
          {
            accepted: true,
            session_expired: false,
            session_id: "sess-1",
            active_seconds: 30,
          },
        ],
        error: null,
      };
    },
  } as unknown as SupabaseClient;

  const okRes = await recordLearningTimeInterval(okSupabase, {
    courseId: COURSE_ID,
    sectionId: SECTION_ID,
    lessonId: LESSON_ID,
    activityType: "solution_video",
    sessionToken: VALID_TOKEN,
    seq: 1,
    deltaSeconds: 30,
  });
  assert.equal(capturedRpcName, "record_learning_interval");
  assert.equal("p_student_id" in capturedParams, false);
  assert.deepEqual(okRes, {
    ok: true,
    accepted: true,
    sessionExpired: false,
    sessionId: "sess-1",
    activeSeconds: 30,
  });
});

test("ActiveLearningSessionTracker tracks playing video, stops on pause/hidden/idle/leader-loss, and retries idempotently", () => {
  let tokenCounter = 0;
  const tracker = new ActiveLearningSessionTracker(
    {
      courseId: COURSE_ID,
      sectionId: SECTION_ID,
      lessonId: LESSON_ID,
      activityType: "explanation_video",
    },
    () => `token-${++tokenCounter}-1234567890`
  );

  // 1. Video starts playing -> initializes session with 0 seconds
  const init = tracker.setState({ isActivityActive: true }, 1_000);
  assert.ok(init);
  assert.equal(init.seq, 0);
  assert.equal(init.deltaSeconds, 0);
  tracker.handleResponse(init, { ok: true, sessionExpired: false });

  // 2. 30 seconds of active playback -> seq 1, 30s
  const tick1 = tracker.tick(31_000);
  assert.ok(tick1);
  assert.equal(tick1.seq, 1);
  assert.equal(tick1.deltaSeconds, 30);

  // Network failure on tick1 -> retry returns exact same seq & delta
  tracker.handleResponse(tick1, { ok: false });
  const retry1 = tracker.tick(40_000);
  assert.deepEqual(retry1, tick1);
  tracker.handleResponse(tick1, { ok: true, sessionExpired: false });

  // 3. Video paused -> flushes remaining 14s and stops counting
  const pauseFlush = tracker.setState({ isActivityActive: false }, 45_000);
  assert.ok(pauseFlush);
  assert.equal(pauseFlush.seq, 2);
  assert.equal(pauseFlush.deltaSeconds, 14);
  assert.equal(tracker.tick(100_000), null);

  // 4. Hidden tab does not count
  tracker.setState({ isActivityActive: true, isTabVisible: false }, 105_000);
  assert.equal(tracker.isTrackingNow(), false);
  assert.equal(tracker.tick(135_000), null);

  // 5. Tab becomes visible -> counts; another tab claims leadership -> stops
  tracker.setState({ isTabVisible: true }, 140_000);
  assert.equal(tracker.isTrackingNow(), true);
  const leaderLostFlush = tracker.setState({ isLeader: false }, 152_000);
  assert.ok(leaderLostFlush);
  assert.equal(leaderLostFlush.deltaSeconds, 12);
  assert.equal(tracker.tick(200_000), null);

  // 6. Idle stops counting
  tracker.setState({ isLeader: true, isIdle: false }, 210_000);
  const idleFlush = tracker.setState({ isIdle: true }, 225_000);
  assert.ok(idleFlush);
  assert.equal(idleFlush.deltaSeconds, 15);
  assert.equal(tracker.tick(260_000), null);
});

test("getStudentLearningTimeSummary and formatLearningDurationAr handle zero and real totals", async () => {
  const emptySupabase = {
    async rpc() {
      return { data: [{ total_seconds: 0, today_seconds: 0 }], error: null };
    },
  } as unknown as SupabaseClient;
  assert.deepEqual(await getStudentLearningTimeSummary(emptySupabase), {
    totalSeconds: 0,
    todaySeconds: 0,
  });

  const realSupabase = {
    async rpc() {
      return {
        data: [{ total_seconds: 45000, today_seconds: 2700 }],
        error: null,
      };
    },
  } as unknown as SupabaseClient;
  assert.deepEqual(await getStudentLearningTimeSummary(realSupabase), {
    totalSeconds: 45000,
    todaySeconds: 2700,
  });

  assert.equal(formatLearningDurationAr(0), "0 دقيقة");
  assert.equal(formatLearningDurationAr(45), "أقل من دقيقة");
  assert.equal(formatLearningDurationAr(2700), "45 دقيقة");
  assert.equal(formatLearningDurationAr(45000), "12 ساعة و30 دقيقة");
});
