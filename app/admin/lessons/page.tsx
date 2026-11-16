import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  LessonsManagementClient,
  LessonItem,
} from '@/components/admin/LessonsManagementClient'
import { Video, ChevronLeft, CreditCard } from 'lucide-react'

export const dynamic = 'force-dynamic'

interface AdminLessonsPageProps {
  searchParams: Promise<{ course?: string; plan?: string }>
}

export default async function AdminLessonsPage({
  searchParams,
}: AdminLessonsPageProps) {
  const { supabase } = await requireAdmin()
  const resolvedSearchParams = await searchParams

  // 1. Fetch courses
  const { data: coursesData } = await supabase
    .from('courses')
    .select('id, title')
    .order('created_at', { ascending: false })

  const courses = coursesData || []
  const coursesMap = new Map(courses.map((c) => [c.id, c.title]))

  // 2. Fetch plans
  const { data: plansData } = await supabase
    .from('course_plans')
    .select('id, course_id, billing_period, term, price')
    .order('created_at', { ascending: false })

  const plans = plansData || []
  const plansMap = new Map(
    plans.map((p) => [
      p.id,
      {
        ...p,
        course_title: coursesMap.get(p.course_id),
      },
    ])
  )

  // 3. Fetch lessons
  const { data: lessonsData } = await supabase
    .from('lessons')
    .select('*')
    .order('lesson_number', { ascending: true })

  const lessons: LessonItem[] = (lessonsData || []).map((l) => ({
    ...l,
    is_published: Boolean(l.is_published),
    plan: plansMap.get(l.plan_id),
  }))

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
            <span className="text-white font-semibold">محتوى الدروس والفيديوهات</span>
          </div>

          <div className="flex items-center gap-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                إدارة محتوى الدروس والفيديوهات
              </h1>
              <p className="text-xs text-white/50">
                إضافة الحصص، ترتيب الدروس، إدارة روابط الشرح وحالة النشر للطلاب
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/plans"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors"
          >
            <CreditCard className="w-3.5 h-3.5 text-primary" />
            <span>إدارة خطط الأسعار</span>
          </Link>
        </div>
      </div>

      {/* Main Lessons Client */}
      <LessonsManagementClient
        initialLessons={lessons}
        courses={courses}
        plans={plans}
        initialCourseId={resolvedSearchParams.course}
        initialPlanId={resolvedSearchParams.plan}
      />
    </div>
  )
}
