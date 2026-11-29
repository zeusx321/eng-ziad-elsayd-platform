-- ============================================================================
-- Incremental Migration: public.student_learning_sessions
-- Compatible with existing columns, FKs, CHECK constraints, and SELECT RLS.
-- ============================================================================

-- 1. Add missing tracking columns safely
ALTER TABLE public.student_learning_sessions
  ADD COLUMN IF NOT EXISTS session_token TEXT,
  ADD COLUMN IF NOT EXISTS last_seq INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS activity_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Africa/Cairo')::date);

UPDATE public.student_learning_sessions
SET session_token = id::text
WHERE session_token IS NULL;

ALTER TABLE public.student_learning_sessions
  ALTER COLUMN session_token SET NOT NULL;

-- 2. Non-conflicting constraints (preserves existing activity_type & 86400s constraints)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.student_learning_sessions'::regclass
      AND conname = 'chk_sls_last_seq'
  ) THEN
    ALTER TABLE public.student_learning_sessions
      ADD CONSTRAINT chk_sls_last_seq CHECK (last_seq >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.student_learning_sessions'::regclass
      AND conname = 'chk_sls_session_token_len'
  ) THEN
    ALTER TABLE public.student_learning_sessions
      ADD CONSTRAINT chk_sls_session_token_len
      CHECK (length(trim(session_token)) >= 16 AND length(session_token) <= 128);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.student_learning_sessions'::regclass
      AND conname = 'uq_sls_student_token_date'
  ) THEN
    ALTER TABLE public.student_learning_sessions
      ADD CONSTRAINT uq_sls_student_token_date
      UNIQUE (student_id, session_token, activity_date);
  END IF;
END $$;

-- 3. Indexes for Cairo daily aggregation, global overlap checks, and lesson lookups
CREATE INDEX IF NOT EXISTS idx_sls_student_date
  ON public.student_learning_sessions (student_id, activity_date DESC);

CREATE INDEX IF NOT EXISTS idx_sls_student_last_active
  ON public.student_learning_sessions (student_id, last_active_at DESC);

CREATE INDEX IF NOT EXISTS idx_sls_student_lesson
  ON public.student_learning_sessions (student_id, lesson_id);

-- 4. Lock down direct table privileges (SELECT only via existing RLS; no direct writes)
ALTER TABLE public.student_learning_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.student_learning_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.student_learning_sessions TO authenticated;

-- 5. Hardened, serialized, idempotent interval recorder with session expiry & Cairo midnight split
CREATE OR REPLACE FUNCTION public.record_learning_interval(
  p_course_id UUID,
  p_section_id UUID,
  p_lesson_id UUID,
  p_activity_type TEXT,
  p_session_token TEXT,
  p_seq INTEGER,
  p_delta_seconds INTEGER
)
RETURNS TABLE (
  accepted BOOLEAN,
  session_expired BOOLEAN,
  session_id UUID,
  active_seconds INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  c_max_delta_seconds CONSTANT INTEGER := 60;
  c_max_idle_seconds  CONSTANT INTEGER := 300; -- 5-minute inactivity expiry
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ;
  v_cairo_date DATE;
  v_cairo_midnight_utc TIMESTAMPTZ;
  v_is_free BOOLEAN;
  v_has_access BOOLEAN := FALSE;
  v_latest_session public.student_learning_sessions%ROWTYPE;
  v_global_last_active TIMESTAMPTZ;
  v_idle_seconds INTEGER;
  v_elapsed_global INTEGER;
  v_credited_delta INTEGER;
  v_interval_start TIMESTAMPTZ;
  v_seconds_since_midnight INTEGER;
  v_pre_midnight_seconds INTEGER;
  v_post_midnight_seconds INTEGER;
BEGIN
  -- 1. Authentication & strict input validation
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthenticated';
  END IF;

  IF p_session_token IS NULL
     OR length(trim(p_session_token)) < 16
     OR length(p_session_token) > 128 THEN
    RAISE EXCEPTION 'Invalid session token';
  END IF;

  IF p_seq IS NULL OR p_seq < 0 THEN
    RAISE EXCEPTION 'Invalid sequence number';
  END IF;

  IF p_delta_seconds IS NULL OR p_delta_seconds < 0 OR p_delta_seconds > c_max_delta_seconds THEN
    RAISE EXCEPTION 'Invalid interval duration';
  END IF;

  IF p_activity_type NOT IN (
    'explanation_video',
    'solution_video',
    'interactive_lesson',
    'practice',
    'quiz'
  ) THEN
    RAISE EXCEPTION 'Invalid activity type';
  END IF;

  -- 2. Verify published course -> section -> lesson hierarchy
  SELECT cs.is_free
  INTO v_is_free
  FROM public.lessons l
  INNER JOIN public.course_sections cs ON cs.id = l.section_id
  INNER JOIN public.courses c ON c.id = l.course_id
  WHERE l.id = p_lesson_id
    AND l.section_id = p_section_id
    AND l.course_id = p_course_id
    AND cs.course_id = p_course_id
    AND l.is_published = TRUE
    AND c.is_published = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lesson or course not found or unpublished';
  END IF;

  -- 3. Explicit entitlement verification (no fallback without course_plan_sections)
  v_now := clock_timestamp();
  IF v_is_free THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.student_unit_enrollments sue
      WHERE sue.student_id = v_user_id
        AND sue.section_id = p_section_id
    ) INTO v_has_access;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.student_subscriptions ss
      INNER JOIN public.course_plans cp ON cp.id = ss.plan_id
      INNER JOIN public.course_plan_sections cps
        ON cps.plan_id = cp.id
       AND cps.section_id = p_section_id
      WHERE ss.student_id = v_user_id
        AND ss.status = 'active'
        AND (ss.starts_at IS NULL OR ss.starts_at <= v_now)
        AND (ss.expires_at IS NULL OR ss.expires_at > v_now)
        AND cp.course_id = p_course_id
    ) INTO v_has_access;
  END IF;

  IF NOT v_has_access THEN
    RAISE EXCEPTION 'Forbidden: no active access to this unit';
  END IF;

  -- 4. Per-student transaction lock to serialize concurrent multi-tab / multi-token writes
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  v_now := clock_timestamp();
  v_cairo_date := (v_now AT TIME ZONE 'Africa/Cairo')::date;
  v_cairo_midnight_utc := (v_cairo_date::timestamp AT TIME ZONE 'Africa/Cairo');

  -- 5. Look up existing session for this student + session_token
  SELECT *
  INTO v_latest_session
  FROM public.student_learning_sessions
  WHERE student_id = v_user_id
    AND session_token = p_session_token
  ORDER BY activity_date DESC
  LIMIT 1
  FOR UPDATE;

  -- New session initialization: ALWAYS credits 0 seconds
  IF NOT FOUND THEN
    INSERT INTO public.student_learning_sessions (
      student_id, course_id, section_id, lesson_id, activity_type,
      session_token, last_seq, activity_date, started_at, last_active_at, active_seconds
    )
    VALUES (
      v_user_id, p_course_id, p_section_id, p_lesson_id, p_activity_type,
      p_session_token, 0, v_cairo_date, v_now, v_now, 0
    )
    RETURNING id, public.student_learning_sessions.active_seconds
    INTO session_id, active_seconds;

    accepted := TRUE;
    session_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Bind session_token to its original course, section, lesson, and activity_type
  IF v_latest_session.course_id <> p_course_id
     OR v_latest_session.section_id <> p_section_id
     OR v_latest_session.lesson_id <> p_lesson_id
     OR v_latest_session.activity_type <> p_activity_type THEN
    RAISE EXCEPTION 'Session token binding mismatch';
  END IF;

  -- Replay / duplicate sequence protection
  IF p_seq = 0 OR p_seq <= v_latest_session.last_seq OR p_delta_seconds = 0 THEN
    accepted := FALSE;
    session_expired := FALSE;
    session_id := v_latest_session.id;
    active_seconds := v_latest_session.active_seconds;
    RETURN NEXT;
    RETURN;
  END IF;

  -- 6. Session expiry check (reject stale sessions after > 5 minutes of inactivity)
  v_idle_seconds := FLOOR(EXTRACT(EPOCH FROM (v_now - v_latest_session.last_active_at)))::INTEGER;
  IF v_idle_seconds > c_max_idle_seconds THEN
    accepted := FALSE;
    session_expired := TRUE;
    session_id := v_latest_session.id;
    active_seconds := v_latest_session.active_seconds;
    RETURN NEXT;
    RETURN;
  END IF;

  -- 7. Global per-student wall-clock bound across ALL tabs & tokens
  SELECT MAX(last_active_at)
  INTO v_global_last_active
  FROM public.student_learning_sessions
  WHERE student_id = v_user_id;

  v_elapsed_global := GREATEST(
    0,
    ROUND(
      EXTRACT(EPOCH FROM (v_now - COALESCE(v_global_last_active, v_latest_session.last_active_at)))
    )::INTEGER
  );
  v_credited_delta := LEAST(p_delta_seconds, LEAST(c_max_delta_seconds, v_elapsed_global));

  IF v_credited_delta <= 0 THEN
    UPDATE public.student_learning_sessions
    SET last_seq = p_seq
    WHERE id = v_latest_session.id;

    accepted := FALSE;
    session_expired := FALSE;
    session_id := v_latest_session.id;
    active_seconds := v_latest_session.active_seconds;
    RETURN NEXT;
    RETURN;
  END IF;

  -- 8. Eligible Cairo midnight transition:
  -- Only split if the non-expired interval [v_now - v_credited_delta, v_now] genuinely spans midnight
  -- AND the previous row belongs to yesterday (v_cairo_date - 1).
  v_interval_start := v_now - make_interval(secs => v_credited_delta);

  IF v_latest_session.activity_date = (v_cairo_date - 1)
     AND v_interval_start < v_cairo_midnight_utc THEN
    v_seconds_since_midnight := GREATEST(
      0,
      FLOOR(EXTRACT(EPOCH FROM (v_now - v_cairo_midnight_utc)))::INTEGER
    );
    v_post_midnight_seconds := LEAST(v_credited_delta, v_seconds_since_midnight);
    v_pre_midnight_seconds := GREATEST(0, v_credited_delta - v_post_midnight_seconds);

    IF v_pre_midnight_seconds > 0 THEN
      UPDATE public.student_learning_sessions
      SET
        last_seq = p_seq,
        last_active_at = v_cairo_midnight_utc,
        active_seconds = LEAST(86400, v_latest_session.active_seconds + v_pre_midnight_seconds)
      WHERE id = v_latest_session.id;
    END IF;

    INSERT INTO public.student_learning_sessions (
      student_id, course_id, section_id, lesson_id, activity_type,
      session_token, last_seq, activity_date, started_at, last_active_at, active_seconds
    )
    VALUES (
      v_user_id, p_course_id, p_section_id, p_lesson_id, p_activity_type,
      p_session_token, p_seq, v_cairo_date, v_cairo_midnight_utc, v_now, LEAST(86400, v_post_midnight_seconds)
    )
    ON CONFLICT (student_id, session_token, activity_date)
    DO UPDATE SET
      last_seq = EXCLUDED.last_seq,
      last_active_at = v_now,
      active_seconds = LEAST(86400, public.student_learning_sessions.active_seconds + v_post_midnight_seconds)
    RETURNING id, public.student_learning_sessions.active_seconds
    INTO session_id, active_seconds;

    accepted := TRUE;
    session_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- If previous row was yesterday but the entire credited interval occurred after midnight,
  -- attribute 100% of v_credited_delta to today's row (no retro-credit to yesterday).
  IF v_latest_session.activity_date < v_cairo_date THEN
    INSERT INTO public.student_learning_sessions (
      student_id, course_id, section_id, lesson_id, activity_type,
      session_token, last_seq, activity_date, started_at, last_active_at, active_seconds
    )
    VALUES (
      v_user_id, p_course_id, p_section_id, p_lesson_id, p_activity_type,
      p_session_token, p_seq, v_cairo_date, v_interval_start, v_now, LEAST(86400, v_credited_delta)
    )
    ON CONFLICT (student_id, session_token, activity_date)
    DO UPDATE SET
      last_seq = EXCLUDED.last_seq,
      last_active_at = v_now,
      active_seconds = LEAST(86400, public.student_learning_sessions.active_seconds + v_credited_delta)
    RETURNING id, public.student_learning_sessions.active_seconds
    INTO session_id, active_seconds;

    accepted := TRUE;
    session_expired := FALSE;
    RETURN NEXT;
    RETURN;
  END IF;

  -- 9. Same Cairo day update
  UPDATE public.student_learning_sessions
  SET
    last_seq = p_seq,
    last_active_at = v_now,
    active_seconds = LEAST(86400, v_latest_session.active_seconds + v_credited_delta)
  WHERE id = v_latest_session.id
  RETURNING id, public.student_learning_sessions.active_seconds
  INTO session_id, active_seconds;

  accepted := TRUE;
  session_expired := FALSE;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.record_learning_interval(UUID, UUID, UUID, TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_learning_interval(UUID, UUID, UUID, TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

-- 6. Efficient RLS-respecting summary RPC for Student Dashboard
CREATE OR REPLACE FUNCTION public.get_student_learning_time_summary()
RETURNS TABLE (
  total_seconds BIGINT,
  today_seconds BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT
    COALESCE(SUM(active_seconds), 0)::BIGINT AS total_seconds,
    COALESCE(
      SUM(active_seconds) FILTER (
        WHERE activity_date = (now() AT TIME ZONE 'Africa/Cairo')::date
      ),
      0
    )::BIGINT AS today_seconds
  FROM public.student_learning_sessions
  WHERE student_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_student_learning_time_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_learning_time_summary() TO authenticated;
