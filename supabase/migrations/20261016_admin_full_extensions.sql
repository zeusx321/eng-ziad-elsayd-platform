-- ==============================================================================
-- Migration: 20261016_admin_full_extensions.sql
-- Description: Full production security policies, storage buckets, audit logs,
--              and discount extensions for the Admin Dashboard.
-- Platform: Eng. Ziad El-Sayed Educational Platform
-- ==============================================================================

-- 1. SECURE HELPER FUNCTION FOR ADMIN VERIFICATION
-- Checks if the currently authenticated user's ID exists in public.admin_users
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

-- Grant execution to authenticated users and service_role
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO service_role;


-- 2. COURSES RLS POLICIES
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- Allow public and students to view only published courses
DROP POLICY IF EXISTS "Public can view published courses" ON public.courses;
CREATE POLICY "Public can view published courses"
ON public.courses
FOR SELECT
TO public
USING (is_published = true OR public.is_admin());

-- Allow verified admins full management permissions on courses
DROP POLICY IF EXISTS "Admins can insert courses" ON public.courses;
CREATE POLICY "Admins can insert courses"
ON public.courses
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update courses" ON public.courses;
CREATE POLICY "Admins can update courses"
ON public.courses
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete courses" ON public.courses;
CREATE POLICY "Admins can delete courses"
ON public.courses
FOR DELETE
TO authenticated
USING (public.is_admin());


-- 3. COURSE PLANS RLS POLICIES
ALTER TABLE public.course_plans ENABLE ROW LEVEL SECURITY;

-- Anyone can view course plans
DROP POLICY IF EXISTS "Public can view course plans" ON public.course_plans;
CREATE POLICY "Public can view course plans"
ON public.course_plans
FOR SELECT
TO public
USING (true);

-- Allow verified admins full management permissions on course plans
DROP POLICY IF EXISTS "Admins can insert course plans" ON public.course_plans;
CREATE POLICY "Admins can insert course plans"
ON public.course_plans
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update course plans" ON public.course_plans;
CREATE POLICY "Admins can update course plans"
ON public.course_plans
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete course plans" ON public.course_plans;
CREATE POLICY "Admins can delete course plans"
ON public.course_plans
FOR DELETE
TO authenticated
USING (public.is_admin());


-- 4. LESSONS RLS POLICIES
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

-- Students view published lessons (admins can view all)
DROP POLICY IF EXISTS "Users can view published lessons" ON public.lessons;
CREATE POLICY "Users can view published lessons"
ON public.lessons
FOR SELECT
TO public
USING (is_published = true OR public.is_admin());

-- Allow verified admins to create, edit, delete lessons
DROP POLICY IF EXISTS "Admins can insert lessons" ON public.lessons;
CREATE POLICY "Admins can insert lessons"
ON public.lessons
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update lessons" ON public.lessons;
CREATE POLICY "Admins can update lessons"
ON public.lessons
FOR UPDATE
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete lessons" ON public.lessons;
CREATE POLICY "Admins can delete lessons"
ON public.lessons
FOR DELETE
TO authenticated
USING (public.is_admin());


-- 5. STORAGE BUCKET CONFIGURATION (course-thumbnails)
-- Create bucket if it doesn't already exist in Supabase storage
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'course-thumbnails',
  'course-thumbnails',
  true,
  5242880, -- 5 MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

-- Storage bucket RLS policies:
-- Anyone can view thumbnail images
DROP POLICY IF EXISTS "Public can view course thumbnails" ON storage.objects;
CREATE POLICY "Public can view course thumbnails"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'course-thumbnails');

-- Only admins can upload, update, and delete course thumbnails
DROP POLICY IF EXISTS "Admins can upload course thumbnails" ON storage.objects;
CREATE POLICY "Admins can upload course thumbnails"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'course-thumbnails' AND public.is_admin()
);

DROP POLICY IF EXISTS "Admins can update course thumbnails" ON storage.objects;
CREATE POLICY "Admins can update course thumbnails"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'course-thumbnails' AND public.is_admin())
WITH CHECK (bucket_id = 'course-thumbnails' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete course thumbnails" ON storage.objects;
CREATE POLICY "Admins can delete course thumbnails"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'course-thumbnails' AND public.is_admin());


-- 6. ADDITIVE TABLE: ADMIN AUDIT LOG
-- Records administrative actions (creation, editing, deletion of courses, plans, lessons)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL, -- e.g. 'CREATE_COURSE', 'UPDATE_PLAN', 'DELETE_LESSON'
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can view audit logs"
ON public.admin_audit_logs
FOR SELECT
TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can insert audit logs"
ON public.admin_audit_logs
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin());


-- 7. ADDITIVE TABLE: DISCOUNTS & PROMOTIONAL CODES (Optional expansion)
CREATE TABLE IF NOT EXISTS public.discounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value NUMERIC NOT NULL CHECK (discount_value > 0),
  is_active BOOLEAN DEFAULT true,
  usage_limit INTEGER DEFAULT NULL,
  times_used INTEGER DEFAULT 0,
  start_date TIMESTAMPTZ DEFAULT NULL,
  end_date TIMESTAMPTZ DEFAULT NULL,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.discounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage discounts" ON public.discounts;
CREATE POLICY "Admins can manage discounts"
ON public.discounts
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can view active discounts" ON public.discounts;
CREATE POLICY "Public can view active discounts"
ON public.discounts
FOR SELECT
TO public
USING (is_active = true AND (end_date IS NULL OR end_date > NOW()));
