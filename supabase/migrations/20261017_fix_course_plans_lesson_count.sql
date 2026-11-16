-- ==============================================================================
-- Migration: 20261017_fix_course_plans_lesson_count.sql
-- Description: Drop check constraint on lesson_count, set default to 0, and allow NULL or 0
-- Platform: Eng. Ziad El-Sayed Educational Platform
-- ==============================================================================

-- 1. Drop check constraint if exists
ALTER TABLE public.course_plans 
  DROP CONSTRAINT IF EXISTS course_plans_lesson_count_check;

-- 2. Ensure lesson_count defaults to 0 and is not restricted to > 0
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'course_plans' 
      AND column_name = 'lesson_count'
  ) THEN
    -- Remove NOT NULL constraint if present
    ALTER TABLE public.course_plans 
      ALTER COLUMN lesson_count DROP NOT NULL;

    -- Set default to 0
    ALTER TABLE public.course_plans 
      ALTER COLUMN lesson_count SET DEFAULT 0;

    -- Update any NULL values to 0
    UPDATE public.course_plans 
    SET lesson_count = 0 
    WHERE lesson_count IS NULL;
  END IF;
END $$;
