-- ============================================================================
-- Phase 2: Student Learning Progress System (Final Security-Hardened)
-- Target: Incremental, non-destructive, idempotent Supabase migration.
--
-- Required Learning Flow Order per Lesson:
--   1. explanation_video (required; duration, unique coverage & session time)
--   2. lesson_summary    (if published: required before quiz; if absent: skipped)
--   3. quiz              (required; assessment_type = 'quiz', published,
--                         server-graded submitted attempt with all questions)
--   4. solution_video    (required; duration, unique coverage & session time)
--
-- Phase 3 Dependency Note:
--   Starting quiz attempts, reading quiz questions, and submitting answers
--   will call public.can_access_lesson_quiz(UUID) in Phase 3 Quiz Engine RPCs.
--   Direct access to assessment_answer_keys remains locked down.
-- ============================================================================

-- 1. Configurable video duration & completion threshold on public.lesson_media

BEGIN;

ALTER TABLE public.lesson_media
  ADD COLUMN IF NOT EXISTS explanation_duration_seconds INTEGER NULL,
  ADD COLUMN IF NOT EXISTS solution_duration_seconds INTEGER NULL,
  ADD COLUMN IF NOT EXISTS completion_threshold_percent SMALLINT NOT NULL DEFAULT 80;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_explanation_duration_pos'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_explanation_duration_pos
      CHECK (explanation_duration_seconds IS NULL OR explanation_duration_seconds > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_solution_duration_pos'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_solution_duration_pos
      CHECK (solution_duration_seconds IS NULL OR solution_duration_seconds > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_completion_threshold_range'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_completion_threshold_range
      CHECK (completion_threshold_percent BETWEEN 50 AND 100);
  END IF;
END $$;

-- 2. Independent per-student, per-lesson activity progress table
CREATE TABLE IF NOT EXISTS public.student_lesson_activity_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES public.course_sections(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed',
  verification_source TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_slap_student_lesson_activity UNIQUE (student_id, lesson_id, activity_type),
  CONSTRAINT chk_slap_activity_type CHECK (
    activity_type IN (
      'explanation_video',
      'lesson_summary',
      'quiz',
      'solution_video'
    )
  ),
  CONSTRAINT chk_slap_status CHECK (status IN ('in_progress', 'completed')),
  CONSTRAINT chk_slap_completed_at_consistency CHECK (
    (status = 'completed' AND completed_at IS NOT NULL)
    OR (status = 'in_progress' AND completed_at IS NULL)
  ),
  CONSTRAINT chk_slap_verification_source CHECK (
    verification_source IN (
      'learning_session',
      'quiz_attempt',
      'summary_view',
      'admin_override'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_slap_student_section_lesson
  ON public.student_lesson_activity_progress (student_id, section_id, lesson_id);

DROP TRIGGER IF EXISTS trg_slap_updated_at ON public.student_lesson_activity_progress;
CREATE TRIGGER trg_slap_updated_at
  BEFORE UPDATE ON public.student_lesson_activity_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

ALTER TABLE public.student_lesson_activity_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.student_lesson_activity_progress FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.student_lesson_activity_progress TO authenticated;

DROP POLICY IF EXISTS "Students can view own activity progress" ON public.student_lesson_activity_progress;
CREATE POLICY "Students can view own activity progress"
ON public.student_lesson_activity_progress
FOR SELECT
TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

-- 3. Unique video segment coverage table (10-second buckets)
-- Prevents repeated playback of the same segment or seeking to the end from
-- artificially satisfying the completion threshold.
CREATE TABLE IF NOT EXISTS public.student_video_coverage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  bucket_size_seconds SMALLINT NOT NULL DEFAULT 10,
  covered_buckets INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  unique_watched_seconds INTEGER NOT NULL DEFAULT 0,
  last_reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_svc_student_lesson_activity UNIQUE (student_id, lesson_id, activity_type),
  CONSTRAINT chk_svc_activity_type CHECK (activity_type IN ('explanation_video', 'solution_video')),
  CONSTRAINT chk_svc_bucket_size CHECK (bucket_size_seconds = 10),
  CONSTRAINT chk_svc_unique_nonneg CHECK (unique_watched_seconds >= 0)
);

DROP TRIGGER IF EXISTS trg_svc_updated_at ON public.student_video_coverage;
CREATE TRIGGER trg_svc_updated_at
  BEFORE UPDATE ON public.student_video_coverage
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

ALTER TABLE public.student_video_coverage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.student_video_coverage FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.student_video_coverage TO authenticated;

DROP POLICY IF EXISTS "Students can view own video coverage" ON public.student_video_coverage;
CREATE POLICY "Students can view own video coverage"
ON public.student_video_coverage
FOR SELECT
TO authenticated
USING (student_id = auth.uid() OR public.is_admin());

-- 4. Internal helper: check if a lesson's activity is published & in-window
CREATE OR REPLACE FUNCTION public._is_lesson_activity_published(
  p_lesson_id UUID,
  p_activity_type TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_rule RECORD;
  v_has_content BOOLEAN := false;
BEGIN
  SELECT is_published, available_from, available_until
  INTO v_rule
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id
    AND activity_type = p_activity_type;

  IF NOT FOUND OR NOT coalesce(v_rule.is_published, false) THEN
    RETURN FALSE;
  END IF;

  IF v_rule.available_from IS NOT NULL AND v_rule.available_from > v_now THEN
    RETURN FALSE;
  END IF;

  IF v_rule.available_until IS NOT NULL AND v_rule.available_until <= v_now THEN
    RETURN FALSE;
  END IF;

  IF p_activity_type = 'lesson_summary' THEN
    SELECT (
      EXISTS (
        SELECT 1 FROM public.lesson_summaries ls
        WHERE ls.lesson_id = p_lesson_id AND ls.is_published = true
      )
      OR EXISTS (
        SELECT 1 FROM public.lesson_media lm
        WHERE lm.lesson_id = p_lesson_id AND lm.notebooklm_is_published = true
      )
    ) INTO v_has_content;
    RETURN v_has_content;
  ELSIF p_activity_type = 'quiz' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.lesson_assessments la
      WHERE la.lesson_id = p_lesson_id
        AND la.assessment_type = 'quiz'
        AND coalesce(to_jsonb(la)->>'is_published', 'true')::boolean = true
    ) INTO v_has_content;
    RETURN v_has_content;
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public._is_lesson_activity_published(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._is_lesson_activity_published(UUID, TEXT) TO service_role;

-- 5. Server-side quiz prerequisite gate (for Phase 3 Quiz Engine RPCs & RLS)
CREATE OR REPLACE FUNCTION public.can_access_lesson_quiz(p_lesson_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_expl_done BOOLEAN := false;
  v_sum_pub BOOLEAN := false;
  v_sum_done BOOLEAN := false;
BEGIN
  IF public.is_admin() THEN
    RETURN TRUE;
  END IF;

  IF v_user_id IS NULL OR p_lesson_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF NOT public.can_access_lesson(p_lesson_id) THEN
    RETURN FALSE;
  END IF;

  IF NOT public._is_lesson_activity_published(p_lesson_id, 'explanation_video')
     OR NOT public._is_lesson_activity_published(p_lesson_id, 'quiz') THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.student_lesson_activity_progress
    WHERE student_id = v_user_id AND lesson_id = p_lesson_id
      AND activity_type = 'explanation_video' AND status = 'completed'
  ) INTO v_expl_done;

  IF NOT v_expl_done THEN
    RETURN FALSE;
  END IF;

  v_sum_pub := public._is_lesson_activity_published(p_lesson_id, 'lesson_summary');
  IF v_sum_pub THEN
    SELECT EXISTS (
      SELECT 1 FROM public.student_lesson_activity_progress
      WHERE student_id = v_user_id AND lesson_id = p_lesson_id
        AND activity_type = 'lesson_summary' AND status = 'completed'
    ) INTO v_sum_done;

    IF NOT v_sum_done THEN
      RETURN FALSE;
    END IF;
  END IF;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.can_access_lesson_quiz(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_lesson_quiz(UUID) TO authenticated, service_role;

-- 6. Unique video segment coverage recorder (10s buckets, wall-clock & span bounded)
CREATE OR REPLACE FUNCTION public.record_video_coverage_segment(
  p_lesson_id UUID,
  p_activity_type TEXT,
  p_start_second INTEGER,
  p_end_second INTEGER
)
RETURNS TABLE (
  unique_watched_seconds INTEGER,
  duration_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  c_bucket_size CONSTANT INTEGER := 10;
  c_max_span_seconds CONSTANT INTEGER := 60;
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ := clock_timestamp();
  v_duration INTEGER;
  v_start_bucket INTEGER;
  v_end_bucket INTEGER;
  v_existing public.student_video_coverage%ROWTYPE;
  v_merged_buckets INTEGER[];
  v_unique_seconds INTEGER;
  v_elapsed_since_last INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated';
  END IF;

  IF p_activity_type NOT IN ('explanation_video', 'solution_video') THEN
    RAISE EXCEPTION 'Invalid video activity type';
  END IF;

  IF p_start_second IS NULL OR p_end_second IS NULL
     OR p_start_second < 0 OR p_end_second <= p_start_second
     OR (p_end_second - p_start_second) > c_max_span_seconds THEN
    RAISE EXCEPTION 'Invalid video segment range';
  END IF;

  IF NOT public.can_access_lesson(p_lesson_id) THEN
    RAISE EXCEPTION 'Forbidden: no active access to this lesson';
  END IF;

  IF NOT public._is_lesson_activity_published(p_lesson_id, p_activity_type) THEN
    RAISE EXCEPTION 'Activity is not published or available';
  END IF;

  -- Enforce sequential unlock before recording solution_video coverage
  IF p_activity_type = 'solution_video' THEN
    IF NOT public.can_access_lesson_quiz(p_lesson_id)
       OR NOT EXISTS (
         SELECT 1 FROM public.student_lesson_activity_progress
         WHERE student_id = v_user_id AND lesson_id = p_lesson_id
           AND activity_type = 'quiz' AND status = 'completed'
       ) THEN
      RAISE EXCEPTION 'Locked: complete prerequisite activities and quiz first';
    END IF;
  END IF;

  SELECT
    CASE
      WHEN p_activity_type = 'explanation_video' THEN lm.explanation_duration_seconds
      ELSE lm.solution_duration_seconds
    END
  INTO v_duration
  FROM public.lesson_media lm
  WHERE lm.lesson_id = p_lesson_id;

  IF v_duration IS NULL OR v_duration <= 0 THEN
    RAISE EXCEPTION 'Video duration is not configured';
  END IF;

  IF p_end_second > v_duration THEN
    RAISE EXCEPTION 'Segment exceeds video duration';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':cov:' || p_lesson_id::text, 0)
  );

  v_start_bucket := floor(p_start_second::numeric / c_bucket_size)::INTEGER;
  v_end_bucket := floor((p_end_second - 1)::numeric / c_bucket_size)::INTEGER;

  SELECT * INTO v_existing
  FROM public.student_video_coverage
  WHERE student_id = v_user_id
    AND lesson_id = p_lesson_id
    AND activity_type = p_activity_type
  FOR UPDATE;

  IF FOUND THEN
    v_elapsed_since_last := GREATEST(
      0,
      CEIL(EXTRACT(EPOCH FROM (v_now - v_existing.last_reported_at)))::INTEGER
    );
    -- Allow up to 2x playback speed + 5s network jitter per wall-clock interval
    IF (p_end_second - p_start_second) > (v_elapsed_since_last * 2 + 5) THEN
      RETURN QUERY SELECT v_existing.unique_watched_seconds, v_duration;
      RETURN;
    END IF;
  END IF;

  SELECT ARRAY(
    SELECT DISTINCT b
    FROM (
      SELECT unnest(coalesce(v_existing.covered_buckets, '{}'::integer[])) AS b
      UNION ALL
      SELECT generate_series(v_start_bucket, v_end_bucket) AS b
    ) s
    ORDER BY b
  ) INTO v_merged_buckets;

  v_unique_seconds := LEAST(v_duration, coalesce(array_length(v_merged_buckets, 1), 0) * c_bucket_size);

  INSERT INTO public.student_video_coverage (
    student_id, lesson_id, activity_type,
    covered_buckets, unique_watched_seconds, last_reported_at
  )
  VALUES (
    v_user_id, p_lesson_id, p_activity_type,
    v_merged_buckets, v_unique_seconds, v_now
  )
  ON CONFLICT (student_id, lesson_id, activity_type) DO UPDATE SET
    covered_buckets = EXCLUDED.covered_buckets,
    unique_watched_seconds = EXCLUDED.unique_watched_seconds,
    last_reported_at = v_now,
    updated_at = v_now;

  RETURN QUERY SELECT v_unique_seconds, v_duration;
END;
$$;

REVOKE ALL ON FUNCTION public.record_video_coverage_segment(UUID, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_video_coverage_segment(UUID, TEXT, INTEGER, INTEGER) TO authenticated, service_role;

-- 7. Server-side receipt for accessing the optional Lesson Summary
CREATE OR REPLACE FUNCTION public.acknowledge_lesson_summary_access(p_lesson_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_course_id UUID;
  v_section_id UUID;
  v_expl_done BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL OR p_lesson_id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF NOT public.can_access_lesson(p_lesson_id) THEN
    RETURN FALSE;
  END IF;

  IF NOT public._is_lesson_activity_published(p_lesson_id, 'explanation_video')
     OR NOT public._is_lesson_activity_published(p_lesson_id, 'lesson_summary') THEN
    RETURN FALSE;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.student_lesson_activity_progress
    WHERE student_id = v_user_id
      AND lesson_id = p_lesson_id
      AND activity_type = 'explanation_video'
      AND status = 'completed'
  ) INTO v_expl_done;

  IF NOT v_expl_done THEN
    RETURN FALSE;
  END IF;

  SELECT l.course_id, l.section_id
  INTO v_course_id, v_section_id
  FROM public.lessons l
  WHERE l.id = p_lesson_id;

  INSERT INTO public.student_lesson_activity_progress (
    student_id, course_id, section_id, lesson_id,
    activity_type, status, verification_source, metadata, completed_at
  )
  VALUES (
    v_user_id, v_course_id, v_section_id, p_lesson_id,
    'lesson_summary', 'in_progress', 'summary_view',
    jsonb_build_object('accessed_at', clock_timestamp()),
    NULL
  )
  ON CONFLICT (student_id, lesson_id, activity_type) DO NOTHING;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.acknowledge_lesson_summary_access(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acknowledge_lesson_summary_access(UUID) TO authenticated, service_role;

-- 8. Server-verified, idempotent, concurrency-safe activity completion RPC
DROP FUNCTION IF EXISTS public.complete_lesson_activity(UUID, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.complete_lesson_activity(
  p_lesson_id UUID,
  p_activity_type TEXT
)
RETURNS TABLE (
  activity_type TEXT,
  completed_at TIMESTAMPTZ,
  already_completed BOOLEAN,
  lesson_completed BOOLEAN,
  lesson_progress_percent INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ := clock_timestamp();
  v_cairo_date DATE := (v_now AT TIME ZONE 'Africa/Cairo')::date;
  v_course_id UUID;
  v_section_id UUID;
  v_expl_pub BOOLEAN := false;
  v_expl_done BOOLEAN := false;
  v_summary_pub BOOLEAN := false;
  v_summary_done BOOLEAN := false;
  v_quiz_pub BOOLEAN := false;
  v_quiz_done BOOLEAN := false;
  v_sol_done BOOLEAN := false;
  v_existing_completed_at TIMESTAMPTZ;
  v_summary_accessed BOOLEAN := false;
  v_verification_source TEXT;
  v_server_metadata JSONB := '{}'::jsonb;
  v_duration_seconds INTEGER;
  v_threshold_percent SMALLINT := 80;
  v_required_seconds INTEGER;
  v_unique_seconds INTEGER := 0;
  v_session_seconds INTEGER := 0;
  v_verified_attempt_id UUID;
  v_total_steps INTEGER := 3;
  v_completed_steps INTEGER := 0;
  v_is_lesson_done BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated';
  END IF;

  IF p_lesson_id IS NULL THEN
    RAISE EXCEPTION 'Invalid lesson ID';
  END IF;

  IF p_activity_type NOT IN (
    'explanation_video',
    'lesson_summary',
    'quiz',
    'solution_video'
  ) THEN
    RAISE EXCEPTION 'Invalid activity type';
  END IF;

  IF NOT public.can_access_lesson(p_lesson_id) THEN
    RAISE EXCEPTION 'Forbidden: no active access to this lesson';
  END IF;

  SELECT l.course_id, l.section_id
  INTO v_course_id, v_section_id
  FROM public.lessons l
  WHERE l.id = p_lesson_id;

  IF NOT public._is_lesson_activity_published(p_lesson_id, p_activity_type) THEN
    RAISE EXCEPTION 'Activity is not published or not currently available';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || p_lesson_id::text, 0)
  );

  v_expl_pub := public._is_lesson_activity_published(p_lesson_id, 'explanation_video');
  v_summary_pub := public._is_lesson_activity_published(p_lesson_id, 'lesson_summary');
  v_quiz_pub := public._is_lesson_activity_published(p_lesson_id, 'quiz');
  v_total_steps := 3 + (CASE WHEN v_summary_pub THEN 1 ELSE 0 END);

  SELECT
    EXISTS (
      SELECT 1 FROM public.student_lesson_activity_progress
      WHERE student_id = v_user_id AND lesson_id = p_lesson_id
        AND activity_type = 'explanation_video' AND status = 'completed'
    ),
    EXISTS (
      SELECT 1 FROM public.student_lesson_activity_progress
      WHERE student_id = v_user_id AND lesson_id = p_lesson_id
        AND activity_type = 'lesson_summary' AND status = 'completed'
    ),
    EXISTS (
      SELECT 1 FROM public.student_lesson_activity_progress
      WHERE student_id = v_user_id AND lesson_id = p_lesson_id
        AND activity_type = 'quiz' AND status = 'completed'
    ),
    EXISTS (
      SELECT 1 FROM public.student_lesson_activity_progress
      WHERE student_id = v_user_id AND lesson_id = p_lesson_id
        AND activity_type = 'solution_video' AND status = 'completed'
    )
  INTO v_expl_done, v_summary_done, v_quiz_done, v_sol_done;

  SELECT slap.completed_at
  INTO v_existing_completed_at
  FROM public.student_lesson_activity_progress slap
  WHERE slap.student_id = v_user_id
    AND slap.lesson_id = p_lesson_id
    AND slap.activity_type = p_activity_type
    AND slap.status = 'completed';

  IF v_existing_completed_at IS NOT NULL THEN
    v_completed_steps :=
      (CASE WHEN v_expl_done THEN 1 ELSE 0 END) +
      (CASE WHEN v_summary_pub AND v_summary_done THEN 1 ELSE 0 END) +
      (CASE WHEN v_quiz_done THEN 1 ELSE 0 END) +
      (CASE WHEN v_sol_done THEN 1 ELSE 0 END);
    v_is_lesson_done := (v_completed_steps = v_total_steps);

    RETURN QUERY SELECT
      p_activity_type,
      v_existing_completed_at,
      TRUE,
      v_is_lesson_done,
      ROUND((v_completed_steps::numeric / v_total_steps::numeric) * 100)::INTEGER;
    RETURN;
  END IF;

  -- Enforce strict sequential navigation & ensure unpublished prerequisites do not unlock next steps
  IF p_activity_type = 'lesson_summary' THEN
    IF NOT v_expl_pub OR NOT v_expl_done THEN
      RAISE EXCEPTION 'Locked: complete published Explanation Video first';
    END IF;
  ELSIF p_activity_type = 'quiz' THEN
    IF NOT v_expl_pub OR NOT v_expl_done THEN
      RAISE EXCEPTION 'Locked: complete published Explanation Video first';
    END IF;
    IF v_summary_pub AND NOT v_summary_done THEN
      RAISE EXCEPTION 'Locked: complete Lesson Summary before taking the Quiz';
    END IF;
  ELSIF p_activity_type = 'solution_video' THEN
    IF NOT v_expl_pub OR NOT v_expl_done
       OR (v_summary_pub AND NOT v_summary_done)
       OR NOT v_quiz_pub OR NOT v_quiz_done THEN
      RAISE EXCEPTION 'Locked: complete prerequisite activities and Lesson Quiz first';
    END IF;
  END IF;

  -- Server-side completion verification
  IF p_activity_type IN ('explanation_video', 'solution_video') THEN
    SELECT
      CASE
        WHEN p_activity_type = 'explanation_video' THEN lm.explanation_duration_seconds
        ELSE lm.solution_duration_seconds
      END,
      coalesce(lm.completion_threshold_percent, 80)
    INTO v_duration_seconds, v_threshold_percent
    FROM public.lesson_media lm
    WHERE lm.lesson_id = p_lesson_id;

    IF v_duration_seconds IS NULL OR v_duration_seconds <= 0 THEN
      RAISE EXCEPTION 'Video duration is not configured for %; cannot verify completion', p_activity_type;
    END IF;

    v_required_seconds := LEAST(
      v_duration_seconds,
      GREATEST(1, CEIL((v_duration_seconds::numeric * v_threshold_percent::numeric) / 100.0)::INTEGER)
    );

    SELECT coalesce(svc.unique_watched_seconds, 0)
    INTO v_unique_seconds
    FROM public.student_video_coverage svc
    WHERE svc.student_id = v_user_id
      AND svc.lesson_id = p_lesson_id
      AND svc.activity_type = p_activity_type;

    SELECT coalesce(SUM(sls.active_seconds), 0)::INTEGER
    INTO v_session_seconds
    FROM public.student_learning_sessions sls
    WHERE sls.student_id = v_user_id
      AND sls.lesson_id = p_lesson_id
      AND sls.activity_type = p_activity_type;

    -- Require BOTH unique segment coverage >= threshold AND wall-clock active session >= 50% of threshold (supports up to 2x speed)
    IF coalesce(v_unique_seconds, 0) < v_required_seconds
       OR v_session_seconds < GREATEST(1, CEIL(v_required_seconds::numeric / 2.0)::INTEGER) THEN
      RAISE EXCEPTION 'Insufficient verified unique video coverage (%/%s unique, %s active) for %',
        coalesce(v_unique_seconds, 0), v_required_seconds, v_session_seconds, p_activity_type;
    END IF;

    v_verification_source := 'learning_session';
    v_server_metadata := jsonb_build_object(
      'unique_watched_seconds', v_unique_seconds,
      'session_active_seconds', v_session_seconds,
      'required_seconds', v_required_seconds,
      'duration_seconds', v_duration_seconds,
      'threshold_percent', v_threshold_percent
    );

  ELSIF p_activity_type = 'lesson_summary' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.student_lesson_activity_progress
      WHERE student_id = v_user_id
        AND lesson_id = p_lesson_id
        AND activity_type = 'lesson_summary'
        AND status = 'in_progress'
    ) INTO v_summary_accessed;

    IF NOT v_summary_accessed THEN
      RAISE EXCEPTION 'Summary must be accessed before confirming completion';
    END IF;

    v_verification_source := 'summary_view';
    v_server_metadata := jsonb_build_object('confirmed_at', v_now);

  ELSIF p_activity_type = 'quiz' THEN
    -- Require published assessment_type = 'quiz', submitted, server-graded, all keyed questions answered
    SELECT aa.id
    INTO v_verified_attempt_id
    FROM public.assessment_attempts aa
    INNER JOIN public.lesson_assessments la ON la.id = aa.assessment_id
    WHERE aa.student_id = v_user_id
      AND la.lesson_id = p_lesson_id
      AND la.assessment_type = 'quiz'
      AND coalesce(to_jsonb(la)->>'is_published', 'true')::boolean = true
      AND aa.submitted_at IS NOT NULL
      AND aa.score IS NOT NULL
      AND aa.score >= 0
      AND (
        SELECT COUNT(DISTINCT aq.id)
        FROM public.assessment_questions aq
        INNER JOIN public.assessment_answer_keys aak ON aak.question_id = aq.id
        WHERE aq.assessment_id = la.id
      ) > 0
      AND (
        SELECT COUNT(DISTINCT ans.question_id)
        FROM public.assessment_answers ans
        INNER JOIN public.assessment_questions aq ON aq.id = ans.question_id
        INNER JOIN public.assessment_answer_keys aak ON aak.question_id = aq.id
        WHERE ans.attempt_id = aa.id
          AND aq.assessment_id = la.id
          AND nullif(trim(coalesce(
            to_jsonb(ans)->>'selected_option',
            to_jsonb(ans)->>'selected_key',
            to_jsonb(ans)->>'answer',
            ''
          )), '') IS NOT NULL
      ) = (
        SELECT COUNT(DISTINCT aq.id)
        FROM public.assessment_questions aq
        INNER JOIN public.assessment_answer_keys aak ON aak.question_id = aq.id
        WHERE aq.assessment_id = la.id
      )
    ORDER BY aa.submitted_at DESC
    LIMIT 1;

    IF v_verified_attempt_id IS NULL THEN
      RAISE EXCEPTION 'No server-graded submitted quiz attempt with all required questions answered found';
    END IF;

    v_verification_source := 'quiz_attempt';
    v_server_metadata := jsonb_build_object('verified_attempt_id', v_verified_attempt_id);
  END IF;

  INSERT INTO public.student_lesson_activity_progress (
    student_id, course_id, section_id, lesson_id,
    activity_type, status, verification_source, metadata, completed_at
  )
  VALUES (
    v_user_id, v_course_id, v_section_id, p_lesson_id,
    p_activity_type, 'completed', v_verification_source, v_server_metadata, v_now
  )
  ON CONFLICT (student_id, lesson_id, activity_type) DO UPDATE SET
    status = 'completed',
    verification_source = EXCLUDED.verification_source,
    metadata = public.student_lesson_activity_progress.metadata || EXCLUDED.metadata,
    completed_at = COALESCE(public.student_lesson_activity_progress.completed_at, v_now),
    updated_at = v_now
  WHERE public.student_lesson_activity_progress.status <> 'completed';

  IF p_activity_type = 'explanation_video' THEN v_expl_done := TRUE; END IF;
  IF p_activity_type = 'lesson_summary' THEN v_summary_done := TRUE; END IF;
  IF p_activity_type = 'quiz' THEN v_quiz_done := TRUE; END IF;
  IF p_activity_type = 'solution_video' THEN v_sol_done := TRUE; END IF;

  v_completed_steps :=
    (CASE WHEN v_expl_done THEN 1 ELSE 0 END) +
    (CASE WHEN v_summary_pub AND v_summary_done THEN 1 ELSE 0 END) +
    (CASE WHEN v_quiz_done THEN 1 ELSE 0 END) +
    (CASE WHEN v_sol_done THEN 1 ELSE 0 END);
  v_is_lesson_done := (v_completed_steps = v_total_steps);

  INSERT INTO public.lesson_progress (
    student_id, lesson_id, video_completed, completed_at, updated_at
  )
  VALUES (
    v_user_id,
    p_lesson_id,
    v_expl_done,
    CASE WHEN v_is_lesson_done THEN v_now ELSE NULL END,
    v_now
  )
  ON CONFLICT (student_id, lesson_id) DO UPDATE SET
    video_completed = (public.lesson_progress.video_completed OR EXCLUDED.video_completed),
    completed_at = COALESCE(public.lesson_progress.completed_at, EXCLUDED.completed_at),
    updated_at = v_now;

  INSERT INTO public.student_activity_days (student_id, activity_date)
  VALUES (v_user_id, v_cairo_date)
  ON CONFLICT (student_id, activity_date) DO NOTHING;

  RETURN QUERY SELECT
    p_activity_type,
    v_now,
    FALSE,
    v_is_lesson_done,
    ROUND((v_completed_steps::numeric / v_total_steps::numeric) * 100)::INTEGER;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_lesson_activity(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_lesson_activity(UUID, TEXT) TO authenticated, service_role;

-- 9. Per-lesson progress & strict unlock state RPC
CREATE OR REPLACE FUNCTION public.get_lesson_progress_state(p_lesson_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_is_admin BOOLEAN := public.is_admin();
  v_expl_pub BOOLEAN;
  v_sum_pub BOOLEAN;
  v_quiz_pub BOOLEAN;
  v_sol_pub BOOLEAN;
  v_expl_at TIMESTAMPTZ;
  v_sum_at TIMESTAMPTZ;
  v_quiz_at TIMESTAMPTZ;
  v_sol_at TIMESTAMPTZ;
  v_expl_done BOOLEAN;
  v_sum_done BOOLEAN;
  v_quiz_done BOOLEAN;
  v_sol_done BOOLEAN;
  v_sum_ok_for_next BOOLEAN;
  v_total_steps INTEGER;
  v_completed_steps INTEGER;
BEGIN
  IF NOT v_is_admin AND NOT public.can_access_lesson(p_lesson_id) THEN
    RETURN NULL;
  END IF;

  v_expl_pub := public._is_lesson_activity_published(p_lesson_id, 'explanation_video');
  v_sum_pub := public._is_lesson_activity_published(p_lesson_id, 'lesson_summary');
  v_quiz_pub := public._is_lesson_activity_published(p_lesson_id, 'quiz');
  v_sol_pub := public._is_lesson_activity_published(p_lesson_id, 'solution_video');

  IF v_user_id IS NOT NULL THEN
    SELECT
      MAX(completed_at) FILTER (WHERE activity_type = 'explanation_video' AND status = 'completed'),
      MAX(completed_at) FILTER (WHERE activity_type = 'lesson_summary' AND status = 'completed'),
      MAX(completed_at) FILTER (WHERE activity_type = 'quiz' AND status = 'completed'),
      MAX(completed_at) FILTER (WHERE activity_type = 'solution_video' AND status = 'completed')
    INTO v_expl_at, v_sum_at, v_quiz_at, v_sol_at
    FROM public.student_lesson_activity_progress
    WHERE student_id = v_user_id
      AND lesson_id = p_lesson_id;
  END IF;

  v_expl_done := v_expl_at IS NOT NULL;
  v_sum_done := v_sum_at IS NOT NULL;
  v_quiz_done := v_quiz_at IS NOT NULL;
  v_sol_done := v_sol_at IS NOT NULL;
  v_sum_ok_for_next := (NOT v_sum_pub) OR v_sum_done;

  v_total_steps := 3 + (CASE WHEN v_sum_pub THEN 1 ELSE 0 END);
  v_completed_steps :=
    (CASE WHEN v_expl_done THEN 1 ELSE 0 END) +
    (CASE WHEN v_sum_pub AND v_sum_done THEN 1 ELSE 0 END) +
    (CASE WHEN v_quiz_done THEN 1 ELSE 0 END) +
    (CASE WHEN v_sol_done THEN 1 ELSE 0 END);

  RETURN jsonb_build_object(
    'lesson_id', p_lesson_id,
    'is_lesson_completed', (v_completed_steps = v_total_steps),
    'completed_required_count', v_completed_steps,
    'total_required_count', v_total_steps,
    'progress_percent', ROUND((v_completed_steps::numeric / v_total_steps::numeric) * 100)::INTEGER,
    'activities', jsonb_build_object(
      'explanation_video', jsonb_build_object(
        'order', 1, 'is_required', true, 'is_published', v_expl_pub,
        'is_unlocked', (v_is_admin OR v_expl_pub),
        'is_completed', v_expl_done, 'completed_at', v_expl_at
      ),
      'lesson_summary', jsonb_build_object(
        'order', 2, 'is_required', v_sum_pub, 'is_published', v_sum_pub,
        'is_skipped', (NOT v_sum_pub),
        'is_unlocked', (v_is_admin OR (v_sum_pub AND v_expl_pub AND v_expl_done)),
        'is_completed', v_sum_done, 'completed_at', v_sum_at
      ),
      'quiz', jsonb_build_object(
        'order', 3, 'is_required', true, 'is_published', v_quiz_pub,
        'is_unlocked', (v_is_admin OR (v_quiz_pub AND v_expl_pub AND v_expl_done AND v_sum_ok_for_next)),
        'is_completed', v_quiz_done, 'completed_at', v_quiz_at
      ),
      'solution_video', jsonb_build_object(
        'order', 4, 'is_required', true, 'is_published', v_sol_pub,
        'is_unlocked', (v_is_admin OR (v_sol_pub AND v_expl_pub AND v_expl_done AND v_sum_ok_for_next AND v_quiz_pub AND v_quiz_done)),
        'is_completed', v_sol_done, 'completed_at', v_sol_at
      )
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_lesson_progress_state(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_lesson_progress_state(UUID) TO authenticated, service_role;

-- 10. Unit progress summary & future Unit Final Exam readiness RPC
CREATE OR REPLACE FUNCTION public.get_unit_progress_summary(p_section_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_is_admin BOOLEAN := public.is_admin();
  v_now TIMESTAMPTZ := now();
  v_course_id UUID;
  v_is_free BOOLEAN;
  v_has_access BOOLEAN := false;
  v_total_lessons INTEGER := 0;
  v_completed_lessons INTEGER := 0;
  v_total_steps INTEGER := 0;
  v_completed_steps INTEGER := 0;
  v_lessons JSONB := '[]'::jsonb;
BEGIN
  IF v_user_id IS NULL OR p_section_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT cs.course_id, cs.is_free
  INTO v_course_id, v_is_free
  FROM public.course_sections cs
  INNER JOIN public.courses c ON c.id = cs.course_id
  WHERE cs.id = p_section_id
    AND (v_is_admin OR c.is_published = TRUE);

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_is_admin THEN
    v_has_access := TRUE;
  ELSIF v_is_free THEN
    SELECT EXISTS (
      SELECT 1 FROM public.student_unit_enrollments sue
      WHERE sue.student_id = v_user_id
        AND sue.course_id = v_course_id
        AND sue.section_id = p_section_id
    ) INTO v_has_access;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.student_subscriptions ss
      INNER JOIN public.course_plans cp ON cp.id = ss.plan_id
      INNER JOIN public.course_plan_sections cps
        ON cps.plan_id = cp.id AND cps.section_id = p_section_id
      WHERE ss.student_id = v_user_id
        AND ss.status = 'active'
        AND (ss.starts_at IS NULL OR ss.starts_at <= v_now)
        AND (ss.expires_at IS NULL OR ss.expires_at > v_now)
        AND cp.course_id = v_course_id
    ) INTO v_has_access;
  END IF;

  IF NOT v_has_access THEN
    RETURN NULL;
  END IF;

  WITH unit_lessons AS (
    SELECT
      l.id,
      l.title,
      l.lesson_number,
      public._is_lesson_activity_published(l.id, 'lesson_summary') AS has_summary,
      (
        EXISTS (
          SELECT 1 FROM public.student_lesson_activity_progress slap
          WHERE slap.lesson_id = l.id AND slap.student_id = v_user_id
            AND slap.activity_type = 'explanation_video' AND slap.status = 'completed'
        )::integer +
        CASE
          WHEN public._is_lesson_activity_published(l.id, 'lesson_summary')
           AND EXISTS (
             SELECT 1 FROM public.student_lesson_activity_progress slap
             WHERE slap.lesson_id = l.id AND slap.student_id = v_user_id
               AND slap.activity_type = 'lesson_summary' AND slap.status = 'completed'
           )
          THEN 1 ELSE 0
        END +
        EXISTS (
          SELECT 1 FROM public.student_lesson_activity_progress slap
          WHERE slap.lesson_id = l.id AND slap.student_id = v_user_id
            AND slap.activity_type = 'quiz' AND slap.status = 'completed'
        )::integer +
        EXISTS (
          SELECT 1 FROM public.student_lesson_activity_progress slap
          WHERE slap.lesson_id = l.id AND slap.student_id = v_user_id
            AND slap.activity_type = 'solution_video' AND slap.status = 'completed'
        )::integer
      ) AS steps_done
    FROM public.lessons l
    WHERE l.section_id = p_section_id
      AND l.course_id = v_course_id
      AND l.is_published = TRUE
  ),
  unit_totals AS (
    SELECT
      id,
      title,
      lesson_number,
      steps_done,
      (3 + CASE WHEN has_summary THEN 1 ELSE 0 END) AS steps_total
    FROM unit_lessons
  )
  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE steps_done = steps_total)::INTEGER,
    coalesce(SUM(steps_total), 0)::INTEGER,
    coalesce(SUM(steps_done), 0)::INTEGER,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'lesson_id', id,
          'lesson_number', lesson_number,
          'title', title,
          'completed_required_count', steps_done,
          'total_required_count', steps_total,
          'progress_percent', ROUND((steps_done::numeric / steps_total::numeric) * 100)::INTEGER,
          'is_completed', (steps_done = steps_total)
        )
        ORDER BY lesson_number ASC
      ),
      '[]'::jsonb
    )
  INTO
    v_total_lessons,
    v_completed_lessons,
    v_total_steps,
    v_completed_steps,
    v_lessons
  FROM unit_totals;

  RETURN jsonb_build_object(
    'course_id', v_course_id,
    'section_id', p_section_id,
    'total_lessons_count', v_total_lessons,
    'completed_lessons_count', v_completed_lessons,
    'total_required_activities', v_total_steps,
    'completed_required_activities', v_completed_steps,
    'unit_progress_percent', CASE
      WHEN v_total_steps > 0
      THEN ROUND((v_completed_steps::numeric / v_total_steps::numeric) * 100)::INTEGER
      ELSE 0
    END,
    'is_unit_exam_unlocked', (v_total_lessons > 0 AND v_completed_lessons = v_total_lessons),
    'lessons', v_lessons
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_unit_progress_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_unit_progress_summary(UUID) TO authenticated, service_role;

-- 11. Upgrade Phase 1's get_student_lesson_content(UUID) to enforce strict Phase 2 sequence
CREATE OR REPLACE FUNCTION public.get_student_lesson_content(p_lesson_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_is_admin BOOLEAN := public.is_admin();
  v_media JSONB := '{}'::jsonb;
  v_legacy_video_url TEXT;
  v_legacy_solution_url TEXT;
  v_expl_pub BOOLEAN := false;
  v_expl_done BOOLEAN := false;
  v_sum_pub BOOLEAN := false;
  v_sum_done BOOLEAN := false;
  v_quiz_pub BOOLEAN := false;
  v_quiz_done BOOLEAN := false;
  v_sum_ok_for_next BOOLEAN := false;
  v_expl_unlocked BOOLEAN := false;
  v_sol_unlocked BOOLEAN := false;
  v_summary_unlocked BOOLEAN := false;
  v_expl_pdf_unlocked BOOLEAN := false;
  v_q_pdf_unlocked BOOLEAN := false;
  v_summary_row RECORD;
  v_resources JSONB := '[]'::jsonb;
BEGIN
  IF NOT v_is_admin AND NOT public.can_access_lesson(p_lesson_id) THEN
    RETURN NULL;
  END IF;

  IF v_user_id IS NOT NULL THEN
    SELECT
      EXISTS (
        SELECT 1 FROM public.student_lesson_activity_progress
        WHERE student_id = v_user_id AND lesson_id = p_lesson_id
          AND activity_type = 'explanation_video' AND status = 'completed'
      ),
      EXISTS (
        SELECT 1 FROM public.student_lesson_activity_progress
        WHERE student_id = v_user_id AND lesson_id = p_lesson_id
          AND activity_type = 'lesson_summary' AND status = 'completed'
      ),
      EXISTS (
        SELECT 1 FROM public.student_lesson_activity_progress
        WHERE student_id = v_user_id AND lesson_id = p_lesson_id
          AND activity_type = 'quiz' AND status = 'completed'
      )
    INTO v_expl_done, v_sum_done, v_quiz_done;
  END IF;

  v_expl_pub := public._is_lesson_activity_published(p_lesson_id, 'explanation_video');
  v_sum_pub := public._is_lesson_activity_published(p_lesson_id, 'lesson_summary');
  v_quiz_pub := public._is_lesson_activity_published(p_lesson_id, 'quiz');
  v_sum_ok_for_next := (NOT v_sum_pub) OR v_sum_done;

  v_expl_unlocked := v_is_admin OR v_expl_pub;
  v_summary_unlocked := v_is_admin OR (v_sum_pub AND v_expl_pub AND v_expl_done);
  v_sol_unlocked := v_is_admin OR (
    public._is_lesson_activity_published(p_lesson_id, 'solution_video')
    AND v_expl_pub
    AND v_expl_done
    AND v_sum_ok_for_next
    AND v_quiz_pub
    AND v_quiz_done
  );
  v_expl_pdf_unlocked := v_is_admin OR public._is_lesson_activity_published(p_lesson_id, 'explanation_pdf');
  v_q_pdf_unlocked := v_is_admin OR public._is_lesson_activity_published(p_lesson_id, 'questions_pdf');

  SELECT coalesce(to_jsonb(lm), '{}'::jsonb)
  INTO v_media
  FROM public.lesson_media lm
  WHERE lm.lesson_id = p_lesson_id;

  SELECT l.video_url, l.solution_url
  INTO v_legacy_video_url, v_legacy_solution_url
  FROM public.lessons l
  WHERE l.id = p_lesson_id;

  IF v_summary_unlocked THEN
    SELECT ls.id, ls.title, ls.content, ls.format, ls.is_published, ls.updated_at
    INTO v_summary_row
    FROM public.lesson_summaries ls
    WHERE ls.lesson_id = p_lesson_id
      AND (v_is_admin OR ls.is_published = true);
  END IF;

  SELECT coalesce(
    jsonb_agg(to_jsonb(lr) ORDER BY lr.display_order ASC),
    '[]'::jsonb
  )
  INTO v_resources
  FROM public.lesson_resources lr
  WHERE lr.lesson_id = p_lesson_id
    AND (v_is_admin OR lr.is_published = true)
    AND (
      v_is_admin
      OR (lr.resource_type = 'explanation_pdf' AND v_expl_pdf_unlocked)
      OR (lr.resource_type = 'questions_pdf' AND v_q_pdf_unlocked)
    );

  RETURN jsonb_build_object(
    'lesson_id', p_lesson_id,
    'explanation_video', CASE
      WHEN v_expl_unlocked AND (v_is_admin OR coalesce((v_media->>'explanation_is_published')::boolean, false))
      THEN jsonb_build_object(
        'is_available', true,
        'video_url', coalesce(
          nullif(v_media->>'explanation_video_url', ''),
          nullif(v_media->>'video_url', ''),
          v_legacy_video_url
        ),
        'stream_uid', coalesce(
          nullif(v_media->>'video_asset_id', ''),
          nullif(v_media->>'explanation_stream_uid', ''),
          nullif(v_media->>'explanation_cloudflare_uid', ''),
          nullif(v_media->>'stream_uid', '')
        ),
        'pretext', v_media->>'explanation_pretext',
        'posttext', v_media->>'explanation_posttext'
      )
      ELSE jsonb_build_object('is_available', false)
    END,
    'solution_video', CASE
      WHEN v_sol_unlocked AND (v_is_admin OR coalesce((v_media->>'solution_is_published')::boolean, false))
      THEN jsonb_build_object(
        'is_available', true,
        'video_url', coalesce(
          nullif(v_media->>'solution_video_url', ''),
          nullif(v_media->>'solution_url', ''),
          v_legacy_solution_url
        ),
        'stream_uid', coalesce(
          nullif(v_media->>'solution_video_asset_id', ''),
          nullif(v_media->>'solution_stream_uid', ''),
          nullif(v_media->>'solution_cloudflare_uid', '')
        ),
        'pretext', v_media->>'solution_pretext',
        'posttext', v_media->>'solution_posttext'
      )
      ELSE jsonb_build_object('is_available', false)
    END,
    'lesson_summary', CASE
      WHEN v_summary_unlocked THEN jsonb_build_object(
        'is_available', true,
        'written_summary', CASE
          WHEN v_summary_row.id IS NOT NULL THEN jsonb_build_object(
            'id', v_summary_row.id,
            'title', v_summary_row.title,
            'content', v_summary_row.content,
            'format', v_summary_row.format
          )
          ELSE NULL
        END,
        'notebooklm_video', CASE
          WHEN v_is_admin OR coalesce((v_media->>'notebooklm_is_published')::boolean, false)
          THEN jsonb_build_object(
            'video_url', nullif(v_media->>'notebooklm_video_url', ''),
            'stream_uid', nullif(v_media->>'notebooklm_stream_uid', ''),
            'pretext', v_media->>'notebooklm_pretext',
            'posttext', v_media->>'notebooklm_posttext'
          )
          ELSE NULL
        END
      )
      ELSE jsonb_build_object('is_available', false)
    END,
    'resources', v_resources
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_student_lesson_content(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_lesson_content(UUID) TO authenticated, service_role;

ROLLBACK;
