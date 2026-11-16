import React from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireAdmin } from '@/lib/auth/require-admin'
import { CourseForm } from '@/components/admin/CourseForm'
import {
  CoursePlansManager,
  PlanWithLessonCount,
} from '@/components/admin/CoursePlansManager'
import {
  ChevronLeft,
  ExternalLink,
  BookOpen,
  ArrowRight,
  Layers,
} from 'lucide-react'
import { Course } from '@/types'

interface CourseEditPageProps {
  params: Promise<{ id: string }>
}

export default async function CourseEditPage({ params }: CourseEditPageProps) {
  const { id } = await params
  const { supabase } = await requireAdmin()

  // 1. Fetch Course
  const { data: courseData, error: courseError } = await supabase
    .from('courses')
    .select('*')
    .eq('id', id)
    .single()

  if (courseError || !courseData) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white/40 text-2xl">
          🔍
        </div>
        <h2 className="text-xl font-bold text-white">الكورس غير موجود</h2>
        <p className="text-sm text-white/50 max-w-md">
          لم يتم العثور على الكورس المطلوب أو قد يكون تم حذفه مؤخراً من قاعدة البيانات.
        </p>
        <Link
          href="/admin/courses"
          className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-[#0B101B] font-bold text-xs"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لقائمة الكورسات</span>
        </Link>
      </div>
    )
  }

  const course: Course = {
    ...courseData,
    created_at: courseData.created_at || new Date().toISOString(),
    updated_at: courseData.updated_at || new Date().toISOString(),
  }

  // 2. Fetch Course Plans
  const { data: plansData } = await supabase
    .from('course_plans')
    .select('*')
    .eq('course_id', id)
    .order('created_at', { ascending: false })

  // 3. Fetch lessons count for each plan
  const plans: PlanWithLessonCount[] = []
  if (plansData && plansData.length > 0) {
    const planIds = plansData.map((p) => p.id)
    const { data: lessonsData } = await supabase
      .from('lessons')
      .select('id, plan_id')
      .in('plan_id', planIds)

    const lessonsMap: Record<string, number> = {}
    if (lessonsData) {
      lessonsData.forEach((l) => {
        lessonsMap[l.plan_id] = (lessonsMap[l.plan_id] || 0) + 1
      })
    }

    plansData.forEach((p) => {
      plans.push({
        ...p,
        lessons_count: lessonsMap[p.id] || 0,
      })
    })
  }

  return (
    <div className="flex flex-col gap-8 pb-12 max-w-6xl mx-auto">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-white/50">
          <Link
            href="/admin"
            className="hover:text-primary transition-colors font-medium"
          >
            لوحة التحكم
          </Link>
          <ChevronLeft className="w-3.5 h-3.5" />
          <Link
            href="/admin/courses"
            className="hover:text-primary transition-colors font-medium"
          >
            الكورسات
          </Link>
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="text-white font-semibold truncate max-w-[200px]">
            {course.title}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/courses/${course.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors"
          >
            <span>معاينة في الموقع</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <Link
            href={`/admin/lessons?course=${course.id}`}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-xs font-bold text-primary transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>إدارة دروس الكورس</span>
          </Link>
        </div>
      </div>

      {/* Section 1: Course Details Form */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-white">تعديل بيانات الكورس</h1>
            <p className="text-xs text-white/50">
              تعديل تفاصيل الكورس، المرحلة، المسار، السعر وحالة النشر
            </p>
          </div>
        </div>

        <CourseForm initialCourse={course} isEditing={true} />
      </div>

      {/* Section 2: Associated Course Plans & Pricing */}
      <div className="pt-6 border-t border-white/10">
        <CoursePlansManager
          courseId={course.id}
          courseTitle={course.title}
          initialPlans={plans}
        />
      </div>
    </div>
  )
}
