-- ============================================================================
-- Phase 1: Lesson Content Database Migration (Redesigned Unit Learning Dashboard)
-- Target: Incremental, non-destructive, idempotent Supabase migration.
--
-- Security & Architecture:
--   1. public.lesson_media (1 row per lesson_id PK):
--      - Separate pretext, posttext, and publication flags for explanation,
--        solution, and optional NotebookLM summary videos.
--      - Admin-ONLY direct table access (all legacy SELECT policies dropped).
--      - Trigger prevents publishing explanation/solution/NotebookLM videos
--        without a valid video source.
--   2. public.lesson_summaries (0..1 per lesson):
--      - Dedicated table for optional written summary (markdown/plain_text only).
--      - Admin-ONLY direct table access; delivered via secure resolver.
--   3. public.lesson_resources:
--      - Preserves existing resource_type ('explanation_pdf', 'questions_pdf')
--        and existing PDF records; adds is_published (DEFAULT false).
--      - Admin-ONLY direct table access; delivered via secure resolver.
--   4. public.lesson_activity_rules:
--      - Independent publication, availability window, and progression rules.
--      - Written summary + NotebookLM video share the single optional
--        'lesson_summary' activity (enforced non-required).
--   5. Legacy lessons.video_url / lessons.solution_url lockdown:
--      - Revokes table-level SELECT on public.lessons from PUBLIC, anon, and
--        authenticated, then re-grants SELECT on all safe columns EXCEPT
--        video_url and solution_url.
--   6. Secure Resolvers:
--      - public.get_student_lesson_content(UUID) for enrolled/subscribed students.
--      - public.get_public_free_lesson_preview(UUID) for public YouTube free-unit
--        previews on /resources (strictly is_free = true, never paid/private).
-- ============================================================================

-- 1. Shared updated_at trigger helper (SECURITY INVOKER)
BEGIN;

CREATE OR REPLACE FUNCTION public.set_row_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 1b. Admin verification helper (required by all RLS policies & resolvers below)
-- Uses auth.uid() and public.admin_users; never trusts user_metadata or email.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- 2. Extend public.lesson_media (1 row per lesson_id)
ALTER TABLE public.lesson_media
  ADD COLUMN IF NOT EXISTS explanation_pretext TEXT,
  ADD COLUMN IF NOT EXISTS explanation_posttext TEXT,
  ADD COLUMN IF NOT EXISTS explanation_is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS solution_pretext TEXT,
  ADD COLUMN IF NOT EXISTS solution_posttext TEXT,
  ADD COLUMN IF NOT EXISTS solution_is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS notebooklm_video_url TEXT,
  ADD COLUMN IF NOT EXISTS notebooklm_stream_uid TEXT,
  ADD COLUMN IF NOT EXISTS notebooklm_pretext TEXT,
  ADD COLUMN IF NOT EXISTS notebooklm_posttext TEXT,
  ADD COLUMN IF NOT EXISTS notebooklm_is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_explanation_pretext_len'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_explanation_pretext_len
      CHECK (explanation_pretext IS NULL OR length(explanation_pretext) <= 20000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_explanation_posttext_len'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_explanation_posttext_len
      CHECK (explanation_posttext IS NULL OR length(explanation_posttext) <= 20000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_solution_pretext_len'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_solution_pretext_len
      CHECK (solution_pretext IS NULL OR length(solution_pretext) <= 20000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_solution_posttext_len'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_solution_posttext_len
      CHECK (solution_posttext IS NULL OR length(solution_posttext) <= 20000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_notebooklm_pretext_len'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_notebooklm_pretext_len
      CHECK (notebooklm_pretext IS NULL OR length(notebooklm_pretext) <= 20000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_notebooklm_posttext_len'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_notebooklm_posttext_len
      CHECK (notebooklm_posttext IS NULL OR length(notebooklm_posttext) <= 20000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_media'::regclass
      AND conname = 'chk_lm_notebooklm_published_has_source'
  ) THEN
    ALTER TABLE public.lesson_media
      ADD CONSTRAINT chk_lm_notebooklm_published_has_source
      CHECK (
        notebooklm_is_published = false
        OR nullif(trim(coalesce(notebooklm_video_url, '')), '') IS NOT NULL
        OR nullif(trim(coalesce(notebooklm_stream_uid, '')), '') IS NOT NULL
      );
  END IF;
END $$;

-- Prevent publishing explanation/solution/NotebookLM videos without a valid source.
-- Runs as SECURITY DEFINER so it can inspect legacy lessons.video_url / solution_url
-- after column-level SELECT on those columns is revoked from authenticated users.
CREATE OR REPLACE FUNCTION public.validate_lesson_media_publish()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_row JSONB := to_jsonb(NEW);
  v_legacy_video_url TEXT;
  v_legacy_solution_url TEXT;
  v_expl_source TEXT;
  v_sol_source TEXT;
BEGIN
  IF NEW.explanation_is_published OR NEW.solution_is_published THEN
    SELECT l.video_url, l.solution_url
    INTO v_legacy_video_url, v_legacy_solution_url
    FROM public.lessons l
    WHERE l.id = NEW.lesson_id;
  END IF;

  IF NEW.explanation_is_published THEN
    v_expl_source := coalesce(
      nullif(trim(coalesce(v_row->>'video_asset_id', '')), ''),
      nullif(trim(coalesce(v_row->>'explanation_video_url', '')), ''),
      nullif(trim(coalesce(v_row->>'explanation_stream_uid', '')), ''),
      nullif(trim(coalesce(v_row->>'explanation_cloudflare_uid', '')), ''),
      nullif(trim(coalesce(v_row->>'explanation_asset_id', '')), ''),
      nullif(trim(coalesce(v_row->>'video_url', '')), ''),
      nullif(trim(coalesce(v_row->>'stream_uid', '')), ''),
      nullif(trim(coalesce(v_legacy_video_url, '')), '')
    );
    IF v_expl_source IS NULL THEN
      RAISE EXCEPTION 'Cannot publish explanation video without a valid video source';
    END IF;
  END IF;

  IF NEW.solution_is_published THEN
    v_sol_source := coalesce(
      nullif(trim(coalesce(v_row->>'solution_video_asset_id', '')), ''),
      nullif(trim(coalesce(v_row->>'solution_video_url', '')), ''),
      nullif(trim(coalesce(v_row->>'solution_url', '')), ''),
      nullif(trim(coalesce(v_row->>'solution_stream_uid', '')), ''),
      nullif(trim(coalesce(v_row->>'solution_cloudflare_uid', '')), ''),
      nullif(trim(coalesce(v_row->>'solution_asset_id', '')), ''),
      nullif(trim(coalesce(v_legacy_solution_url, '')), '')
    );
    IF v_sol_source IS NULL THEN
      RAISE EXCEPTION 'Cannot publish solution video without a valid video source';
    END IF;
  END IF;

  IF NEW.notebooklm_is_published THEN
    IF nullif(trim(coalesce(NEW.notebooklm_video_url, '')), '') IS NULL
       AND nullif(trim(coalesce(NEW.notebooklm_stream_uid, '')), '') IS NULL THEN
      RAISE EXCEPTION 'Cannot publish NotebookLM summary video without a valid video source';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_lesson_media_publish() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_lesson_media_publish() TO service_role;

DROP TRIGGER IF EXISTS trg_lesson_media_updated_at ON public.lesson_media;
CREATE TRIGGER trg_lesson_media_updated_at
  BEFORE UPDATE ON public.lesson_media
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

DROP TRIGGER IF EXISTS trg_lesson_media_validate_publish ON public.lesson_media;
CREATE TRIGGER trg_lesson_media_validate_publish
  BEFORE INSERT OR UPDATE ON public.lesson_media
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_lesson_media_publish();

-- 3. Extend public.lesson_resources for independent PDF publication
-- Preserves resource_type ('explanation_pdf', 'questions_pdf') and existing PDF records.
ALTER TABLE public.lesson_resources
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.lesson_resources'::regclass
      AND conname = 'chk_lesson_resources_display_order'
  ) THEN
    ALTER TABLE public.lesson_resources
      ADD CONSTRAINT chk_lesson_resources_display_order
      CHECK (display_order >= 0);
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_lesson_resources_updated_at ON public.lesson_resources;
CREATE TRIGGER trg_lesson_resources_updated_at
  BEFORE UPDATE ON public.lesson_resources
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

CREATE INDEX IF NOT EXISTS idx_lesson_resources_lesson_order
  ON public.lesson_resources (lesson_id, display_order);

-- 4. Dedicated table for optional written lesson summaries (0..1 per lesson)
-- Restricts format to 'markdown' or 'plain_text' (no raw HTML storage).
CREATE TABLE IF NOT EXISTS public.lesson_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  title TEXT NULL,
  content TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT 'markdown',
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_lesson_summaries_lesson UNIQUE (lesson_id),
  CONSTRAINT chk_ls_content_nonempty CHECK (
    length(trim(content)) > 0 AND length(content) <= 100000
  ),
  CONSTRAINT chk_ls_title_len CHECK (
    title IS NULL OR length(title) <= 200
  ),
  CONSTRAINT chk_ls_format CHECK (
    format IN ('markdown', 'plain_text')
  )
);

DROP TRIGGER IF EXISTS trg_lesson_summaries_updated_at ON public.lesson_summaries;
CREATE TRIGGER trg_lesson_summaries_updated_at
  BEFORE UPDATE ON public.lesson_summaries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

-- 5. Independent publication, requirement, availability, and progression rules
-- Written summary and NotebookLM video share the single optional 'lesson_summary' activity.
CREATE TABLE IF NOT EXISTS public.lesson_activity_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT false,
  available_from TIMESTAMPTZ NULL,
  available_until TIMESTAMPTZ NULL,
  prerequisite_activity_type TEXT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_lar_lesson_activity UNIQUE (lesson_id, activity_type),
  CONSTRAINT chk_lar_activity_type CHECK (
    activity_type IN (
      'explanation_video',
      'solution_video',
      'lesson_summary',
      'explanation_pdf',
      'questions_pdf',
      'practice',
      'quiz'
    )
  ),
  CONSTRAINT chk_lar_summary_optional CHECK (
    activity_type <> 'lesson_summary' OR is_required = false
  ),
  CONSTRAINT chk_lar_prerequisite_type CHECK (
    prerequisite_activity_type IS NULL
    OR (
      prerequisite_activity_type <> activity_type
      AND prerequisite_activity_type IN (
        'explanation_video',
        'solution_video',
        'explanation_pdf',
        'questions_pdf',
        'practice',
        'quiz'
      )
    )
  ),
  CONSTRAINT chk_lar_display_order CHECK (display_order >= 0),
  CONSTRAINT chk_lar_availability_window CHECK (
    available_until IS NULL
    OR available_from IS NULL
    OR available_until > available_from
  )
);

DROP TRIGGER IF EXISTS trg_lesson_activity_rules_updated_at ON public.lesson_activity_rules;
CREATE TRIGGER trg_lesson_activity_rules_updated_at
  BEFORE UPDATE ON public.lesson_activity_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

-- 6. Lock down legacy lessons.video_url and lessons.solution_url at the table+column grant level
-- In PostgreSQL, table-level GRANT SELECT overrides column-level REVOKE, so we revoke
-- table-level SELECT first and re-grant SELECT on all columns except video_url and solution_url.
DO $$
DECLARE
  v_safe_cols TEXT;
BEGIN
  REVOKE SELECT ON TABLE public.lessons FROM PUBLIC, anon, authenticated;

  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
  INTO v_safe_cols
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'lessons'
    AND column_name NOT IN ('video_url', 'solution_url');

  IF v_safe_cols IS NOT NULL THEN
    EXECUTE format(
      'GRANT SELECT (%s) ON TABLE public.lessons TO anon, authenticated',
      v_safe_cols
    );
  END IF;

  GRANT SELECT ON TABLE public.lessons TO service_role;
END $$;

-- 7. Server-side lesson entitlement helper
CREATE OR REPLACE FUNCTION public.can_access_lesson(p_lesson_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_course_id UUID;
  v_section_id UUID;
  v_is_free BOOLEAN;
BEGIN
  IF public.is_admin() THEN
    RETURN TRUE;
  END IF;

  IF v_user_id IS NULL OR p_lesson_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT l.course_id, l.section_id, cs.is_free
  INTO v_course_id, v_section_id, v_is_free
  FROM public.lessons l
  INNER JOIN public.course_sections cs ON cs.id = l.section_id
  INNER JOIN public.courses c ON c.id = l.course_id
  WHERE l.id = p_lesson_id
    AND cs.course_id = l.course_id
    AND l.is_published = TRUE
    AND c.is_published = TRUE;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  IF v_is_free THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.student_unit_enrollments sue
      WHERE sue.student_id = v_user_id
        AND sue.course_id = v_course_id
        AND sue.section_id = v_section_id
    );
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.student_subscriptions ss
    INNER JOIN public.course_plans cp ON cp.id = ss.plan_id
    INNER JOIN public.course_plan_sections cps
      ON cps.plan_id = cp.id
     AND cps.section_id = v_section_id
    WHERE ss.student_id = v_user_id
      AND ss.status = 'active'
      AND (ss.starts_at IS NULL OR ss.starts_at <= v_now)
      AND (ss.expires_at IS NULL OR ss.expires_at > v_now)
      AND cp.course_id = v_course_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.can_access_lesson(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_lesson(UUID) TO authenticated, service_role;

-- 8. Secure Student Lesson Content Resolver
-- Note: Does NOT use legacy lesson_progress booleans as proof of activity completion;
-- activities with a non-null prerequisite_activity_type fail closed for non-admins until
-- Phase 2 activity-level progress is implemented.
CREATE OR REPLACE FUNCTION public.get_student_lesson_content(p_lesson_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_is_admin BOOLEAN := public.is_admin();
  v_media JSONB := '{}'::jsonb;
  v_legacy_video_url TEXT;
  v_legacy_solution_url TEXT;
  v_rule_expl RECORD;
  v_rule_sol RECORD;
  v_rule_summary RECORD;
  v_rule_expl_pdf RECORD;
  v_rule_q_pdf RECORD;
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

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_expl
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'explanation_video';

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_sol
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'solution_video';

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_summary
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'lesson_summary';

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_expl_pdf
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'explanation_pdf';

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_q_pdf
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'questions_pdf';

  v_expl_unlocked := v_is_admin OR (
    coalesce(v_rule_expl.is_published, false)
    AND (v_rule_expl.available_from IS NULL OR v_rule_expl.available_from <= v_now)
    AND (v_rule_expl.available_until IS NULL OR v_rule_expl.available_until > v_now)
    AND v_rule_expl.prerequisite_activity_type IS NULL
  );

  v_sol_unlocked := v_is_admin OR (
    coalesce(v_rule_sol.is_published, false)
    AND (v_rule_sol.available_from IS NULL OR v_rule_sol.available_from <= v_now)
    AND (v_rule_sol.available_until IS NULL OR v_rule_sol.available_until > v_now)
    AND v_rule_sol.prerequisite_activity_type IS NULL
  );

  v_summary_unlocked := v_is_admin OR (
    coalesce(v_rule_summary.is_published, false)
    AND (v_rule_summary.available_from IS NULL OR v_rule_summary.available_from <= v_now)
    AND (v_rule_summary.available_until IS NULL OR v_rule_summary.available_until > v_now)
    AND v_rule_summary.prerequisite_activity_type IS NULL
  );

  v_expl_pdf_unlocked := v_is_admin OR (
    coalesce(v_rule_expl_pdf.is_published, false)
    AND (v_rule_expl_pdf.available_from IS NULL OR v_rule_expl_pdf.available_from <= v_now)
    AND (v_rule_expl_pdf.available_until IS NULL OR v_rule_expl_pdf.available_until > v_now)
    AND v_rule_expl_pdf.prerequisite_activity_type IS NULL
  );

  v_q_pdf_unlocked := v_is_admin OR (
    coalesce(v_rule_q_pdf.is_published, false)
    AND (v_rule_q_pdf.available_from IS NULL OR v_rule_q_pdf.available_from <= v_now)
    AND (v_rule_q_pdf.available_until IS NULL OR v_rule_q_pdf.available_until > v_now)
    AND v_rule_q_pdf.prerequisite_activity_type IS NULL
  );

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

-- 9. Public Free-Unit YouTube Preview Resolver (for /resources/[track]/[unitNumber]/[lessonNumber])
-- Strictly limited to published lessons in course_sections.is_free = true;
-- never returns paid unit videos, private PDFs, summaries, or unpublished/locked videos.
CREATE OR REPLACE FUNCTION public.get_public_free_lesson_preview(p_lesson_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
STABLE
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_legacy_video_url TEXT;
  v_legacy_solution_url TEXT;
  v_media JSONB := '{}'::jsonb;
  v_rule_expl RECORD;
  v_rule_sol RECORD;
  v_expl_ok BOOLEAN := false;
  v_sol_ok BOOLEAN := false;
BEGIN
  IF p_lesson_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT l.video_url, l.solution_url
  INTO v_legacy_video_url, v_legacy_solution_url
  FROM public.lessons l
  INNER JOIN public.course_sections cs ON cs.id = l.section_id
  INNER JOIN public.courses c ON c.id = l.course_id
  WHERE l.id = p_lesson_id
    AND cs.course_id = l.course_id
    AND cs.is_free = TRUE
    AND l.is_published = TRUE
    AND c.is_published = TRUE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_expl
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'explanation_video';

  SELECT is_published, available_from, available_until, prerequisite_activity_type
  INTO v_rule_sol
  FROM public.lesson_activity_rules
  WHERE lesson_id = p_lesson_id AND activity_type = 'solution_video';

  SELECT coalesce(to_jsonb(lm), '{}'::jsonb)
  INTO v_media
  FROM public.lesson_media lm
  WHERE lm.lesson_id = p_lesson_id;

  v_expl_ok := coalesce(v_rule_expl.is_published, false)
    AND (v_rule_expl.available_from IS NULL OR v_rule_expl.available_from <= v_now)
    AND (v_rule_expl.available_until IS NULL OR v_rule_expl.available_until > v_now)
    AND v_rule_expl.prerequisite_activity_type IS NULL
    AND coalesce((v_media->>'explanation_is_published')::boolean, false);

  v_sol_ok := coalesce(v_rule_sol.is_published, false)
    AND (v_rule_sol.available_from IS NULL OR v_rule_sol.available_from <= v_now)
    AND (v_rule_sol.available_until IS NULL OR v_rule_sol.available_until > v_now)
    AND v_rule_sol.prerequisite_activity_type IS NULL
    AND coalesce((v_media->>'solution_is_published')::boolean, false);

  RETURN jsonb_build_object(
    'lesson_id', p_lesson_id,
    'explanation_video_url', CASE
      WHEN v_expl_ok THEN coalesce(
        nullif(v_media->>'explanation_video_url', ''),
        nullif(v_media->>'video_url', ''),
        v_legacy_video_url
      )
      ELSE NULL
    END,
    'explanation_video_asset_id', CASE
      WHEN v_expl_ok THEN nullif(v_media->>'video_asset_id', '')
      ELSE NULL
    END,
    'solution_video_url', CASE
      WHEN v_sol_ok THEN coalesce(
        nullif(v_media->>'solution_video_url', ''),
        nullif(v_media->>'solution_url', ''),
        v_legacy_solution_url
      )
      ELSE NULL
    END,
    'solution_video_asset_id', CASE
      WHEN v_sol_ok THEN nullif(v_media->>'solution_video_asset_id', '')
      ELSE NULL
    END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_free_lesson_preview(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_free_lesson_preview(UUID) TO anon, authenticated, service_role;

-- 10. Strict Admin-ONLY RLS on raw content tables (drop ALL existing policies first)
DO $$
DECLARE
  v_pol RECORD;
BEGIN
  FOR v_pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('lesson_media', 'lesson_resources', 'lesson_summaries', 'lesson_activity_rules')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      v_pol.policyname,
      v_pol.schemaname,
      v_pol.tablename
    );
  END LOOP;
END $$;

-- 10a. public.lesson_media (Admin-ONLY)
ALTER TABLE public.lesson_media ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_media FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lesson_media TO authenticated;

CREATE POLICY "Admins can view lesson media"
ON public.lesson_media FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins can insert lesson media"
ON public.lesson_media FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update lesson media"
ON public.lesson_media FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete lesson media"
ON public.lesson_media FOR DELETE TO authenticated
USING (public.is_admin());

-- 10b. public.lesson_resources (Admin-ONLY direct access)
ALTER TABLE public.lesson_resources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_resources FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lesson_resources TO authenticated;

CREATE POLICY "Admins can view lesson resources"
ON public.lesson_resources FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins can insert lesson resources"
ON public.lesson_resources FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update lesson resources"
ON public.lesson_resources FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete lesson resources"
ON public.lesson_resources FOR DELETE TO authenticated
USING (public.is_admin());

-- 10c. public.lesson_summaries (Admin-ONLY direct access)
ALTER TABLE public.lesson_summaries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_summaries FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lesson_summaries TO authenticated;

CREATE POLICY "Admins can view lesson summaries"
ON public.lesson_summaries FOR SELECT TO authenticated
USING (public.is_admin());

CREATE POLICY "Admins can insert lesson summaries"
ON public.lesson_summaries FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update lesson summaries"
ON public.lesson_summaries FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete lesson summaries"
ON public.lesson_summaries FOR DELETE TO authenticated
USING (public.is_admin());

-- 10d. public.lesson_activity_rules
ALTER TABLE public.lesson_activity_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_activity_rules FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.lesson_activity_rules TO authenticated;

CREATE POLICY "Authorized users can view available lesson activity rules"
ON public.lesson_activity_rules FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR (
    is_published = true
    AND (available_from IS NULL OR available_from <= now())
    AND (available_until IS NULL OR available_until > now())
    AND public.can_access_lesson(lesson_id)
  )
);

CREATE POLICY "Admins can insert lesson activity rules"
ON public.lesson_activity_rules FOR INSERT TO authenticated
WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update lesson activity rules"
ON public.lesson_activity_rules FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete lesson activity rules"
ON public.lesson_activity_rules FOR DELETE TO authenticated
USING (public.is_admin());

ROLLBACK;