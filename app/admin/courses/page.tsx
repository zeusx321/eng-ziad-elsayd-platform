import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import { Course } from '@/types'
import { CoursesManagementClient } from '@/components/admin/CoursesManagementClient'
import { BookOpen, ArrowRight, AlertCircle } from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'إدارة الكورسات | لوحة الإدارة',
  description: 'إدارة واستعراض الكورسات والمراحل الدراسية والأسعار وحالة النشر.',
}

export default async function AdminCoursesPage() {
  const { supabase } = await requireAdmin()

  const { data, error } = await supabase
    .from('courses')
    .select('id, title, slug, description, subject, grade, track, price, thumbnail_url, is_published, created_at, updated_at')
    .order('created_at', { ascending: false })

  const courses: Course[] = (data as Course[]) || []

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* ── Breadcrumb & Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Link href="/admin" className="hover:text-primary transition-colors">
              لوحة الإدارة
            </Link>
            <span>/</span>
            <span className="text-white/80">الكورسات</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-primary" />
            <span>إدارة الكورسات</span>
          </h1>
          <p className="text-xs sm:text-sm text-white/60">
            عرض وتصفية جميع المقررات الدراسية المسجلة في المنصة وتفاصيل الأسعار والمراحل.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white text-xs font-medium transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة للرئيسية</span>
          </Link>
        </div>
      </div>

      {/* ── Error Banner if Query Failed ── */}
      {error && (
        <div className="p-5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">حدث خطأ أثناء جلب الكورسات:</p>
            <p className="text-xs text-red-300/80 mt-1">{error.message}</p>
          </div>
        </div>
      )}

      {/* ── Client Filtering and Table ── */}
      <CoursesManagementClient initialCourses={courses} />
    </div>
  )
}
