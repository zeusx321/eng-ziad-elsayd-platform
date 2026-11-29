import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import { LessonsManagementClient } from '@/components/admin/LessonsManagementClient'
import {
  AdminCourseOption,
  AdminCourseSection,
  AdminLessonItem,
} from '@/types'
import { isValidUuid } from '@/lib/lessons/validation'
import { BookOpen, ChevronLeft, Layers } from 'lucide-react'

export const dynamic = 'force-dynamic'

interface AdminLessonsPageProps {
  searchParams: Promise<{ course?: string; unit?: string }>
}

export default async function AdminLessonsPage({
  searchParams,
}: AdminLessonsPageProps) {
  const { supabase } = await requireAdmin()
  const resolvedSearchParams = await searchParams

  const requestedCourseId = isValidUuid(resolvedSearchParams.course)
    ? resolvedSearchParams.course.trim()
    : null
  const requestedUnitId = isValidUuid(resolvedSearchParams.unit)
    ? resolvedSearchParams.unit.trim()
    : null

  // Fetch courses; when valid course/unit params are present, load scoped sections & lessons in parallel
  const [coursesRes, sectionsRes, lessonSectionRefsRes, unitLessonsRes] =
    await Promise.all([
      supabase
        .from('courses')
        .select('id, title, slug, track, grade, is_published')
        .order('created_at', { ascending: false }),
      requestedCourseId
        ? supabase
            .from('course_sections')
            .select('id, course_id, title, description, position, is_free')
            .eq('course_id', requestedCourseId)
            .order('position', { ascending: true })
        : Promise.resolve({ data: null, error: null }),
      requestedCourseId
        ? supabase
            .from('lessons')
            .select('section_id')
            .eq('course_id', requestedCourseId)
        : Promise.resolve({ data: null, error: null }),
      requestedCourseId && requestedUnitId
        ? supabase
            .from('lessons')
            .select(
              'id, course_id, section_id, title, description, lesson_number, is_published, created_at'
            )
            .eq('course_id', requestedCourseId)
            .eq('section_id', requestedUnitId)
            .order('lesson_number', { ascending: true })
        : Promise.resolve({ data: null, error: null }),
    ])

  const courses: AdminCourseOption[] = (coursesRes.data || []).map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    track: c.track,
    grade: c.grade,
    is_published: Boolean(c.is_published),
  }))

  const selectedCourse = requestedCourseId
    ? courses.find((c) => c.id === requestedCourseId) ?? null
    : null

  // Count lessons per section in a single pass
  const sectionCounts = new Map<string, number>()
  if (selectedCourse && lessonSectionRefsRes.data) {
    for (const row of lessonSectionRefsRes.data) {
      if (row.section_id) {
        sectionCounts.set(
          row.section_id,
          (sectionCounts.get(row.section_id) || 0) + 1
        )
      }
    }
  }

  const sections: AdminCourseSection[] =
    selectedCourse && sectionsRes.data
      ? sectionsRes.data.map((s) => ({
          id: s.id,
          course_id: s.course_id,
          title: s.title,
          description: s.description ?? null,
          position: s.position,
          is_free: Boolean(s.is_free),
          lessons_count: sectionCounts.get(s.id) || 0,
        }))
      : []

  const selectedSection =
    selectedCourse && requestedUnitId
      ? sections.find((s) => s.id === requestedUnitId) ?? null
      : null

  const lessons: AdminLessonItem[] =
    selectedCourse && selectedSection && unitLessonsRes.data
      ? unitLessonsRes.data.map((l) => ({
          id: l.id,
          course_id: l.course_id,
          section_id: l.section_id,
          title: l.title,
          description: l.description ?? null,
          lesson_number: l.lesson_number,
          is_published: Boolean(l.is_published),
          created_at: l.created_at ?? null,
        }))
      : []

  const initialError =
    coursesRes.error?.message ||
    sectionsRes.error?.message ||
    unitLessonsRes.error?.message ||
    null

  return (
    <div className="flex flex-col gap-8 pb-12 max-w-7xl mx-auto">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Link
              href="/admin"
              className="hover:text-primary transition-colors font-medium"
            >
              لوحة التحكم
            </Link>
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="text-white font-semibold">إدارة الدروس</span>
          </div>

          <div className="flex items-center gap-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                إدارة الدروس والوحدات
              </h1>
              <p className="text-xs text-white/50">
                اختر الكورس ثم الوحدة الدراسية لإضافة الدروس، تعديل ترتيبها، والتحكم في النشر
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {selectedCourse && (
            <Link
              href={`/admin/courses/${selectedCourse.id}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-primary" />
              <span>تفاصيل الكورس</span>
            </Link>
          )}
          <Link
            href="/admin/courses"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-primary" />
            <span>جميع الكورسات</span>
          </Link>
        </div>
      </div>

      {/* Course -> Unit -> Lesson Management Client */}
      <LessonsManagementClient
        courses={courses}
        selectedCourse={selectedCourse}
        sections={sections}
        selectedSection={selectedSection}
        lessons={lessons}
        initialError={initialError}
      />
    </div>
  )
}
