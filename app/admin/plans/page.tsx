import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  PlansManagementClient,
  PlanItem,
} from '@/components/admin/PlansManagementClient'
import { CreditCard, ChevronLeft, Layers } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminPlansPage() {
  const { supabase } = await requireAdmin()

  // 1. Fetch all courses
  const { data: coursesData } = await supabase
    .from('courses')
    .select('id, title, grade, track')
    .order('created_at', { ascending: false })

  const courses = (coursesData || []).map((c) => ({
    id: c.id,
    title: c.title,
    grade: c.grade,
    track: c.track,
  }))

  const coursesMap = new Map(courses.map((c) => [c.id, c]))

  // 2. Fetch all plans
  const { data: plansData } = await supabase
    .from('course_plans')
    .select('*')
    .order('created_at', { ascending: false })

  // 3. Fetch lesson counts per plan
  const plans: PlanItem[] = []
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
        course: coursesMap.get(p.course_id),
        lessons_count: lessonsMap[p.id] || 0,
      })
    })
  }

  return (
    <div className="flex flex-col gap-8 pb-12 max-w-7xl mx-auto">
      {/* Page Header & Breadcrumbs */}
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
            <span className="text-white font-semibold">خطط الاشتراك والأسعار</span>
          </div>

          <div className="flex items-center gap-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                إدارة خطط الاشتراك والأسعار
              </h1>
              <p className="text-xs text-white/50">
                التحكم في الأسعار (شهري 170 ج.م / ترم 370 ج.م) والاشتراكات لجميع الكورسات
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/lessons"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/80 hover:text-white transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>الانتقال لإدارة الدروس</span>
          </Link>
        </div>
      </div>

      {/* Main Plans Manager */}
      <PlansManagementClient initialPlans={plans} courses={courses} />
    </div>
  )
}
