import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  StudentsManagementClient,
  StudentProfile,
} from '@/components/admin/StudentsManagementClient'
import { Users, ChevronLeft } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminStudentsPage() {
  const { supabase } = await requireAdmin()

  // 1. Fetch profiles safely
  const { data: profilesData, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, created_at')
    .order('created_at', { ascending: false })
    .limit(300)

  // 2. Fetch lesson progress counts
  const { data: progressData } = await supabase
    .from('lesson_progress')
    .select('student_id')

  const progressCountMap: Record<string, number> = {}
  if (progressData) {
    progressData.forEach((item) => {
      if (item.student_id) {
        progressCountMap[item.student_id] =
          (progressCountMap[item.student_id] || 0) + 1
      }
    })
  }

  const profiles: StudentProfile[] = (profilesData || []).map((p) => ({
    ...p,
    completed_lessons_count: progressCountMap[p.id] || 0,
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
            <span className="text-white font-semibold">الطلاب والمسجلين</span>
          </div>

          <div className="flex items-center gap-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                دليل الطلاب والحسابات المسجلة
              </h1>
              <p className="text-xs text-white/50">
                عرض بيانات الطلاب المسجلين بالمنصة، أرقام التواصل ومتابعة إنجاز الدروس
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Students Directory */}
      <StudentsManagementClient initialProfiles={profiles} />
    </div>
  )
}
