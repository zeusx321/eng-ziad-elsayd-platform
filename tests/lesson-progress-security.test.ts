import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Phase 2 migration enforces normalized quiz verification, duration check, strict RLS, and sequential gating", () => {
  const rootDir = process.cwd();
  const migrationPath = path.join(
    rootDir,
    "supabase",
    "migrations",
    "20261129153500_student_activity_progress_phase2.sql"
  );
  const sql = fs.readFileSync(migrationPath, "utf8");

  // 1. Normalized quiz tables & quiz-only check (no practice assessments)
  assert.match(sql, /la\.assessment_type = 'quiz'/);
  assert.match(sql, /FROM public\.assessment_attempts aa/);
  assert.match(sql, /INNER JOIN public\.lesson_assessments la/);
  assert.match(sql, /FROM public\.assessment_questions aq/);
  assert.match(sql, /INNER JOIN public\.assessment_answer_keys aak/);
  assert.match(sql, /FROM public\.assessment_answers ans/);
  assert.equal(
    sql.includes("j.aj->'answers'"),
    false,
    "Quiz verification must use normalized assessment_answers, not JSON answers"
  );

  // 2. Unique video segment coverage + no 60-second fallback
  assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.student_video_coverage/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.record_video_coverage_segment/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.can_access_lesson_quiz/);
  assert.equal(
    sql.includes("c_fallback_min_video_seconds"),
    false,
    "Must not fall back to 60s when video duration is unconfigured"
  );
  assert.match(
    sql,
    /IF v_duration_seconds IS NULL OR v_duration_seconds <= 0 THEN\s*RAISE EXCEPTION/
  );

  // 3. No client-supplied metadata parameter in complete_lesson_activity
  assert.match(
    sql,
    /CREATE OR REPLACE FUNCTION public\.complete_lesson_activity\(\s*p_lesson_id UUID,\s*p_activity_type TEXT\s*\)/
  );

  // 4. Strict SELECT-only RLS on student_lesson_activity_progress
  assert.match(
    sql,
    /REVOKE ALL ON TABLE public\.student_lesson_activity_progress FROM PUBLIC, anon, authenticated;/
  );
  assert.match(
    sql,
    /GRANT SELECT ON TABLE public\.student_lesson_activity_progress TO authenticated;/
  );

  // 5. Summary access receipt + sequential gating + dynamic denominator (3 + published summary)
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.acknowledge_lesson_summary_access/);
  assert.match(sql, /v_total_steps := 3 \+ \(CASE WHEN v_summary_pub THEN 1 ELSE 0 END\)/);
  assert.match(sql, /v_sum_ok_for_next := \(NOT v_sum_pub\) OR v_sum_done/);
});
